import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { UserRole } from '@prisma/client';

export interface OrganizationMembership {
  id: string;
  name: string;
  slug: string;
  role: string;
  joinedAt: Date;
}

export interface UserOrganizationStatus {
  hasOrganization: boolean;
  redirectTo: string;
  message?: string;
  organizations?: {
    owned: Array<{ id: string; name: string; slug: string }>;
    member: OrganizationMembership[];
  };
}

export interface OnboardingStep {
  action: string;
  title: string;
  description: string;
  priority: string;
}

export interface PendingInvitation {
  id: string;
  email: string;
  status: string;
  expiresAt: Date;
  workspace?: {
    name: string;
    slug: string;
  } | null;
  organization?: {
    name: string;
    slug: string;
  } | null;
}

export interface NextAction {
  action: string;
  title: string;
  description: string;
  priority: 'high' | 'medium' | 'low';
  url?: string;
}

@Injectable()
export class OrgService {
  constructor(private prisma: PrismaService) {}

  async createOrganization(name: string, tenantId: string, ownerId: string) {
    const baseSlug = name
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '-')
      .replace(/-+/g, '-');
    const slug = `${baseSlug}-${Date.now()}`;

    const organization = await this.prisma.organization.create({
      data: {
        name,
        slug,
        ownerId,
      },
    });

    await this.prisma.userOrganizationRole.create({
      data: {
        userId: ownerId,
        orgId: organization.id,
        role: UserRole.ORG_ADMIN,
      },
    });

    return organization;
  }

  async checkUserOrganizationStatus(
    userId: string,
  ): Promise<UserOrganizationStatus> {
    const ownedOrganizations = await this.prisma.organization.findMany({
      where: { ownerId: userId },
      select: { id: true, name: true, slug: true },
    });

    const organizationMemberships =
      await this.prisma.userOrganizationRole.findMany({
        where: { userId, isActive: true },
        include: {
          organization: {
            select: { id: true, name: true, slug: true },
          },
        },
      });

    const hasOrganizations =
      ownedOrganizations.length > 0 || organizationMemberships.length > 0;

    if (!hasOrganizations) {
      return {
        hasOrganization: false,
        redirectTo: '/create-organization',
        message: 'Please create an organization to get started',
      };
    }

    const isAdmin =
      ownedOrganizations.length > 0 ||
      organizationMemberships.some((m) => m.role === UserRole.ORG_ADMIN);

    return {
      hasOrganization: true,
      redirectTo: isAdmin ? '/admin-dashboard' : '/user-dashboard',
      organizations: {
        owned: ownedOrganizations,
        member: organizationMemberships.map((m) => ({
          id: m.organization!.id,
          name: m.organization!.name,
          slug: m.organization!.slug,
          role: m.role,
          joinedAt: m.joinedAt,
        })),
      },
    };
  }

  async getOrganizationById(ownerId: string, id: string) {
    const organization = await this.prisma.organization.findFirst({
      where: {
        id,
        OR: [
          { ownerId },
          {
            userOrganizationRoles: {
              some: { userId: ownerId, isActive: true },
            },
          },
        ],
      },
      include: {
        userOrganizationRoles: {
          where: { isActive: true },
          select: { userId: true, role: true, joinedAt: true },
        },
        workspaces: {
          select: { id: true, name: true, slug: true },
        },
      },
    });

    if (!organization) {
      throw new NotFoundException('Organization not found or access denied');
    }

    return organization;
  }

  async checkOwnership(ownerId: string, orgId: string) {
    const organization = await this.prisma.organization.findFirst({
      where: { id: orgId, ownerId },
    });
    return !!organization;
  }

  async listOrganizations(userId: string) {
    const ownedOrgs = await this.prisma.organization.findMany({
      where: { ownerId: userId },
      select: {
        id: true,
        name: true,
        slug: true,
        createdAt: true,
        _count: { select: { workspaces: true, userOrganizationRoles: true } },
      },
    });

    const memberOrgs = await this.prisma.userOrganizationRole.findMany({
      where: { userId, isActive: true },
      include: {
        organization: {
          select: {
            id: true,
            name: true,
            slug: true,
            createdAt: true,
            _count: {
              select: { workspaces: true, userOrganizationRoles: true },
            },
          },
        },
      },
    });

    return {
      owned: ownedOrgs.map((org) => ({ ...org, role: 'ORG_ADMIN' })),
      member: memberOrgs.map((m) => ({
        ...m.organization,
        role: m.role,
        joinedAt: m.joinedAt,
      })),
    };
  }

  async listOrganizationWorkspaces(userId: string, orgId: string) {
    const membership = await this.prisma.userOrganizationRole.findFirst({
      where: { userId, orgId, isActive: true },
    });

    const isOwner = await this.prisma.organization.findFirst({
      where: { id: orgId, ownerId: userId },
    });

    if (!membership && !isOwner) {
      throw new ForbiddenException('Access denied to this organization');
    }

    return this.prisma.workspace.findMany({
      where: { orgId },
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        createdAt: true,
        _count: { select: { users: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async deleteOrganization(orgId: string, userId: string) {
    const organization = await this.prisma.organization.findFirst({
      where: { id: orgId, ownerId: userId },
    });

    if (!organization) {
      throw new ForbiddenException(
        'Only organization owners can delete organizations',
      );
    }

    await this.prisma.organization.delete({
      where: { id: orgId },
    });

    return { message: 'Organization deleted successfully' };
  }

  /**
   * Get user redirection logic based on their organization and workspace status
   * Implements the redirection logic from PRD section 7
   */
  async getUserRedirectionLogic(userId: string, userEmail: string) {
    // Check for pending invitations first
    const pendingInvitations = await this.prisma.invitation.findMany({
      where: {
        email: userEmail,
        status: 'PENDING',
        expiresAt: { gt: new Date() },
      },
      include: {
        organization: {
          select: { id: true, name: true, slug: true },
        },
        workspace: {
          select: { id: true, name: true, slug: true },
        },
      },
    });

    // Get user's organizations (owned and member)
    const ownedOrganizations = await this.prisma.organization.findMany({
      where: { ownerId: userId },
      select: {
        id: true,
        name: true,
        slug: true,
        createdAt: true,
        _count: {
          select: {
            workspaces: true,
            userOrganizationRoles: { where: { isActive: true } },
          },
        },
      },
    });

    const organizationMemberships =
      await this.prisma.userOrganizationRole.findMany({
        where: { userId, isActive: true },
        include: {
          organization: {
            select: {
              id: true,
              name: true,
              slug: true,
              _count: {
                select: {
                  workspaces: true,
                  userOrganizationRoles: { where: { isActive: true } },
                },
              },
            },
          },
        },
        orderBy: { joinedAt: 'desc' },
      });

    // Get user's workspaces
    const userWorkspaces = await this.prisma.userWorkspaceRole.findMany({
      where: { userId, isActive: true },
      include: {
        workspace: {
          select: {
            id: true,
            name: true,
            slug: true,
            description: true,
            organization: {
              select: { id: true, name: true, slug: true },
            },
          },
        },
      },
      orderBy: { joinedAt: 'desc' },
    });

    const hasOwnedOrganizations = ownedOrganizations.length > 0;
    const hasMembershipOrganizations = organizationMemberships.length > 0;
    const hasAnyOrganization =
      hasOwnedOrganizations || hasMembershipOrganizations;

    // Determine user state and redirect logic
    if (!hasAnyOrganization && pendingInvitations.length === 0) {
      // Case 1: First-time user (no org)
      return {
        redirectTo: 'onboarding',
        userState: 'FIRST_TIME_USER',
        message: "Welcome! Let's start by creating your organization.",
        nextActions: [
          {
            action: 'CREATE_ORGANIZATION',
            title: 'Create Organization',
            description: 'Set up your organization to get started',
            priority: 'high' as const,
            url: '/onboarding/create-organization',
          },
        ],
      };
    }

    if (pendingInvitations.length > 0 && !hasAnyOrganization) {
      // Case 2: User with pending invitations but no existing organizations
      return {
        redirectTo: 'dashboard',
        userState: 'USER_WITH_PENDING_INVITATIONS',
        message: `You have ${pendingInvitations.length} pending invitation${pendingInvitations.length > 1 ? 's' : ''}.`,
        pendingInvitations: pendingInvitations.map((inv) => ({
          id: inv.id,
          email: inv.email,
          role: inv.role,
          token: inv.token,
          expiresAt: inv.expiresAt,
          invitedBy: inv.invitedBy,
          organization: inv.organization,
          workspace: inv.workspace,
        })),
        nextActions: [
          {
            action: 'ACCEPT_INVITATIONS',
            title: 'Accept Invitations',
            description: 'Review and accept your pending invitations',
            priority: 'high' as const,
          },
        ],
      };
    }

    // Determine primary organization and role
    let primaryOrganization: any = null;
    let primaryRole: string = '';
    let isOwner = false;

    if (hasOwnedOrganizations) {
      // Prioritize owned organizations
      const ownedOrg = ownedOrganizations[0];
      primaryOrganization = {
        id: ownedOrg.id,
        name: ownedOrg.name,
        slug: ownedOrg.slug,
        role: 'ORG_ADMIN',
        isOwner: true,
        joinedAt: ownedOrg.createdAt,
        workspacesCount: ownedOrg._count.workspaces,
        membersCount: ownedOrg._count.userOrganizationRoles,
      };
      primaryRole = 'ORG_ADMIN';
      isOwner = true;
    } else if (hasMembershipOrganizations) {
      // Use first membership organization
      const membershipOrg = organizationMemberships[0];
      if (membershipOrg.organization) {
        primaryOrganization = {
          id: membershipOrg.organization.id,
          name: membershipOrg.organization.name,
          slug: membershipOrg.organization.slug,
          role: membershipOrg.role,
          isOwner: false,
          joinedAt: membershipOrg.joinedAt,
          workspacesCount: membershipOrg.organization._count.workspaces,
          membersCount: membershipOrg.organization._count.userOrganizationRoles,
        };
        primaryRole = membershipOrg.role;
        isOwner = false;
      }
    }

    // Build complete organization data
    const allOrganizations = [
      ...ownedOrganizations.map((org) => ({
        id: org.id,
        name: org.name,
        slug: org.slug,
        role: 'ORG_ADMIN' as const,
        isOwner: true,
        joinedAt: org.createdAt,
      })),
      ...organizationMemberships
        .filter((membership) => membership.organization)
        .map((membership) => ({
          id: membership.organization!.id,
          name: membership.organization!.name,
          slug: membership.organization!.slug,
          role: membership.role,
          isOwner: false,
          joinedAt: membership.joinedAt,
        })),
    ];

    // Build workspaces data
    const workspacesData = {
      accessible: userWorkspaces.map((userWorkspace) => ({
        id: userWorkspace.workspace.id,
        name: userWorkspace.workspace.name,
        slug: userWorkspace.workspace.slug,
        description: userWorkspace.workspace.description,
        role: userWorkspace.role,
        organization: userWorkspace.workspace.organization,
        joinedAt: userWorkspace.joinedAt,
        isActive: userWorkspace.isActive,
      })),
      totalCount: userWorkspaces.length,
    };

    // Determine redirect based on primary role
    if (primaryRole === 'ORG_ADMIN' || isOwner) {
      // Case 3: Admin users → Admin Dashboard
      return {
        redirectTo: 'admin',
        userState: 'USER_WITH_ORG_ADMIN_ROLE',
        message: 'Welcome back! You have admin access to your organization.',
        organizations: {
          primary: primaryOrganization,
          all: allOrganizations,
        },
        workspaces: workspacesData,
        pendingInvitations: pendingInvitations.map((inv) => ({
          id: inv.id,
          email: inv.email,
          role: inv.role,
          expiresAt: inv.expiresAt,
          invitedBy: inv.invitedBy,
          organization: inv.organization,
          workspace: inv.workspace,
        })),
        nextActions: this.getAdminNextActions(
          primaryOrganization,
          workspacesData,
        ),
      };
    } else {
      // Case 4: Member users → User Dashboard
      return {
        redirectTo: 'dashboard',
        userState: 'USER_WITH_ORG_MEMBER_ROLE',
        message: 'Welcome back! Access your workspaces below.',
        organizations: {
          primary: primaryOrganization,
          all: allOrganizations,
        },
        workspacesData: workspacesData,
        pendingInvitations: pendingInvitations.map((inv) => ({
          id: inv.id,
          email: inv.email,
          role: inv.role,
          expiresAt: inv.expiresAt,
          invitedBy: inv.invitedBy,
          organization: inv.organization,
          workspace: inv.workspace,
        })),
        nextActions: this.getMemberNextActions(workspacesData),
      };
    }
  }

  /**
   * Generate next actions for admin users
   */
  private getAdminNextActions(
    primaryOrganization: any,
    workspacesData: any,
  ): NextAction[] {
    const actions: NextAction[] = [];

    if (workspacesData.totalCount === 0) {
      actions.push({
        action: 'CREATE_WORKSPACE',
        title: 'Create Your First Workspace',
        description: 'Set up a workspace to start collaborating with your team',
        priority: 'high',
        url: '/admin/workspaces/create',
      });
    }

    if (primaryOrganization?.membersCount <= 1) {
      actions.push({
        action: 'INVITE_MEMBERS',
        title: 'Invite Team Members',
        description: 'Grow your organization by inviting team members',
        priority: 'medium',
        url: '/admin/members/invite',
      });
    }

    actions.push({
      action: 'VIEW_ANALYTICS',
      title: 'View Organization Analytics',
      description: "Check your organization's usage and performance",
      priority: 'low',
      url: '/admin/analytics',
    });

    return actions;
  }

  /**
   * Generate next actions for member users
   */
  private getMemberNextActions(workspacesData: any): NextAction[] {
    const actions: NextAction[] = [];

    if (workspacesData.totalCount === 0) {
      actions.push({
        action: 'BROWSE_WORKSPACES',
        title: 'Browse Available Workspaces',
        description: 'Discover workspaces you can join in your organization',
        priority: 'high',
        url: '/dashboard/browse-workspaces',
      });
    } else {
      actions.push({
        action: 'ACCESS_WORKSPACE',
        title: 'Access Your Workspaces',
        description: 'Start working in your assigned workspaces',
        priority: 'medium',
      });
    }

    return actions;
  }
}
