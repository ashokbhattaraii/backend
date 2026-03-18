import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  HttpStatus,
  HttpException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '@prisma/prisma.service';
import { removeOrgUploadDir } from '@common/utils/upload-path.util';
import { UserRole, OnboardingStatus, Prisma, DocumentStatus } from '@prisma-client';
import { UpdateOrganizationDto } from './dto';
import { unlink } from 'fs/promises';
import { dirname, join } from 'path';
import { cleanupEmptyDirectory } from '@common/utils/multipart-upload.util';
import { EmbeddingService } from '@modules/embedding/embedding.service';
import {
  MemberOrganization,
  Organization,
  OwnedOrganization,
  pendingInvitationItems,
  primaryOrg,
  UserOrganizationStatus,
  UserRedirectionResult,
  Workspace,
} from './org.interface';
import { generateApiKey } from '@utils/api-key.util';
import { API_KEY_PREFIX } from '@common/constants/api-key';

@Injectable()
export class OrgService {
  constructor(
    private prisma: PrismaService,
    private embeddingService: EmbeddingService,
  ) {}

  async createOrganization(name: string, ownerId: string, sector: string): Promise<Organization> {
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
        sector,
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

  async checkUserOrganizationStatus(userId: string): Promise<UserOrganizationStatus> {
    const ownedOrganizations = await this.prisma.organization.findMany({
      where: { ownerId: userId },
      select: { id: true, name: true, slug: true },
    });

    const organizationMemberships = await this.prisma.userOrganizationRole.findMany({
      where: { userId, isActive: true },
      include: {
        organization: {
          select: {
            id: true,
            name: true,
            slug: true,
            sector: true,
            url: true,
          },
        },
      },
    });

    const hasOrganizations = ownedOrganizations.length > 0 || organizationMemberships.length > 0;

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
          sector: m.organization!.sector,
          url: m.organization!.url,
          role: m.role,
          joinedAt: m.joinedAt,
        })),
      },
    };
  }

  async getOrganizationById(ownerId: string, id: string): Promise<Organization> {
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

  async checkOwnership(ownerId: string, orgId: string): Promise<boolean> {
    const organization = await this.prisma.organization.findFirst({
      where: { id: orgId, ownerId },
    });
    return !!organization;
  }
  async listOrganizations(userId: string): Promise<{
    owned: OwnedOrganization[];
    member: MemberOrganization[];
  }> {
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

  async listOrganizationWorkspaces(userId: string, orgId: string): Promise<Partial<Workspace>[]> {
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

  async ensureOrgAdminAccess(orgId: string, userId: string): Promise<Organization> {
    const organization = await this.prisma.organization.findUnique({
      where: { id: orgId },
    });
    if (!organization) {
      throw new NotFoundException('Organization not found');
    }

    if (organization.ownerId === userId) {
      return organization;
    }

    const membership = await this.prisma.userOrganizationRole.findFirst({
      where: {
        orgId,
        userId,
        isActive: true,
        role: UserRole.ORG_ADMIN,
      },
    });

    if (!membership) {
      throw new ForbiddenException('Only organization admins can perform this action');
    }

    return organization;
  }

  async updateOrganization(
    orgId: string,
    dto: UpdateOrganizationDto,
    userId: string,
  ): Promise<Organization> {
    const organization = await this.prisma.organization.findUnique({
      where: { id: orgId },
    });
    if (!organization) {
      throw new NotFoundException('Organization not found');
    }

    const isOwner = organization.ownerId === userId;
    const membership = await this.prisma.userOrganizationRole.findFirst({
      where: { orgId, userId, isActive: true },
    });
    const isAdmin = membership?.role === UserRole.ORG_ADMIN;

    if (!isOwner && !isAdmin) {
      throw new ForbiddenException(
        'Only organization owners or org admins can update this organization',
      );
    }

    const data: Record<string, unknown> = {};
    if (dto.name) {
      const baseSlug = dto.name
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '-')
        .replace(/-+/g, '-');
      data.name = dto.name;
      data.slug = `${baseSlug}-${Date.now()}`;
    }

    if (dto.sector !== undefined) {
      data.sector = dto.sector;
    }

    if (dto.url !== undefined) {
      data.url = dto.url;
    }

    const updated = await this.prisma.organization.update({
      where: { id: orgId },
      data,
    });

    return updated;
  }

  async deleteOrganization(orgId: string, userId: string): Promise<{ message: string }> {
    const organization = await this.prisma.organization.findFirst({
      where: { id: orgId, ownerId: userId },
    });

    if (!organization) {
      throw new ForbiddenException('Only organization owners can delete organizations');
    }

    await removeOrgUploadDir(orgId).catch(() => undefined);

    await this.prisma.organization.delete({
      where: { id: orgId },
    });

    return { message: 'Organization deleted successfully' };
  }

  // Remove organization's logo file from disk (if stored under uploads) and clear DB field
  async removeOrganizationLogo(orgId: string): Promise<Organization> {
    const organization = await this.prisma.organization.findUnique({
      where: { id: orgId },
    });

    if (!organization) {
      throw new NotFoundException('Organization not found');
    }

    const url = organization.url;
    if (!url) {
      // Nothing to remove
      return organization;
    }

    // Try to determine local file path if the stored url references uploads
    let absPath: string | null = null;
    try {
      const normalized = url.replace(/^\/+/, ''); // remove leading slashes
      if (normalized.startsWith('uploads/')) {
        absPath = join(process.cwd(), normalized);
      } else {
        const idx = normalized.indexOf('uploads/');
        if (idx !== -1) {
          absPath = join(process.cwd(), normalized.slice(idx));
        }
      }
    } catch {
      absPath = null;
    }

    if (absPath) {
      // Attempt to unlink file; ignore errors
      await unlink(absPath).catch(() => undefined);

      // Cleanup empty directories up to uploads root
      const parentDir = dirname(absPath);
      await cleanupEmptyDirectory(parentDir).catch(() => undefined);
    }

    // Clear url in DB
    const updated = await this.prisma.organization.update({
      where: { id: orgId },
      data: { url: null },
    });

    return updated;
  }

  /**
   * Get user redirection logic based on their organization and workspace status
   * Implements the redirection logic from PRD section 7
   */
  async getUserRedirectionLogic(userId: string, userEmail: string): Promise<UserRedirectionResult> {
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
    let pendingInvitationItems: pendingInvitationItems[] = [];
    if (pendingInvitations.length > 0) {
      // Collect inviter IDs and fetch their email/full_name from auth.users
      const inviterIds = pendingInvitations.map((inv) => inv.invitedBy);
      const uniqueInviterIds = [...new Set(inviterIds)];
      const usersFromAuth = await this.prisma.$queryRawUnsafe<
        { id: string; email: string; full_name: string | null }[]
      >(
        `SELECT id, email, raw_user_meta_data->>'full_name' AS "full_name"
      FROM auth.users
      WHERE id = ANY($1::uuid[])`,
        uniqueInviterIds,
      );

      const inviterMap = Object.fromEntries(
        usersFromAuth.map((u) => [u.id, { email: u.email, full_name: u.full_name }]),
      );

      pendingInvitationItems = pendingInvitations.map((inv) => ({
        id: inv.id,
        email: inv.email,
        role: inv.role,
        token: inv.token,
        expiresAt: inv.expiresAt,
        invitedBy: {
          id: inv.invitedBy,
          email: inviterMap[inv.invitedBy]?.email || '',
          full_name: inviterMap[inv.invitedBy]?.full_name || '',
        },
        organization: inv.organization,
        workspace: inv.workspace,
      }));
    }

    // Get user's organizations (owned and member)
    const ownedOrganizations = await this.prisma.organization.findMany({
      where: { ownerId: userId },
      select: {
        id: true,
        name: true,
        slug: true,
        sector: true,
        url: true,
        createdAt: true,
        _count: {
          select: {
            workspaces: true,
            userOrganizationRoles: { where: { isActive: true } },
          },
        },
      },
    });

    const organizationMemberships = await this.prisma.userOrganizationRole.findMany({
      where: { userId, isActive: true },
      include: {
        organization: {
          select: {
            id: true,
            name: true,
            slug: true,
            sector: true,
            url: true,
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
            sector: true,
            url: true,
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
    const hasAnyOrganization = hasOwnedOrganizations || hasMembershipOrganizations;

    // Determine user state and redirect logic
    if (!hasAnyOrganization && pendingInvitations.length === 0) {
      // Case 1: First-time user (no org)
      return {
        redirectTo: 'onboarding',
        userState: 'FIRST_TIME_USER',
        message: "Welcome! Let's start by creating your organization.",
      };
    }

    if (pendingInvitations.length > 0 && !hasAnyOrganization) {
      // Case 2: User with pending invitations but no existing organizations
      return {
        redirectTo: 'dashboard',
        userState: 'USER_WITH_PENDING_INVITATIONS',
        message: `You have ${pendingInvitations.length} pending invitation${pendingInvitations.length > 1 ? 's' : ''}.`,
        pendingInvitations: pendingInvitationItems,
      };
    }

    // Determine primary organization and role
    let primaryOrganization: primaryOrg | null = null;
    let primaryRole: string = '';
    let isOwner = false;

    if (hasOwnedOrganizations) {
      // Prioritize owned organizations
      const ownedOrg = ownedOrganizations[0];
      primaryOrganization = {
        id: ownedOrg.id,
        name: ownedOrg.name,
        slug: ownedOrg.slug,
        sector: ownedOrg.sector,
        url: ownedOrg.url,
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
          sector: membershipOrg.organization.sector,
          url: membershipOrg.organization.url,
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
    // Create a Set of owned organization IDs to avoid duplicates
    const ownedOrgIds = new Set(ownedOrganizations.map((org) => org.id));

    const allOrganizations = [
      ...ownedOrganizations.map((org) => ({
        id: org.id,
        name: org.name,
        slug: org.slug,
        sector: org.sector,
        url: org.url,
        role: 'ORG_ADMIN',
        isOwner: true,
        joinedAt: org.createdAt,
      })),
      ...organizationMemberships
        .filter(
          (membership) => membership.organization && !ownedOrgIds.has(membership.organization.id),
        )
        .map((membership) => ({
          id: membership.organization!.id,
          name: membership.organization!.name,
          slug: membership.organization!.slug,
          sector: membership.organization!.sector,
          url: membership.organization!.url,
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
        sector: userWorkspace.workspace.sector,
        url: userWorkspace.workspace.url,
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
        message: 'Welcome back, Org Admin!',
        organizations: {
          primary: primaryOrganization,
          all: allOrganizations,
        },
        workspaces: workspacesData,
        pendingInvitations: pendingInvitationItems,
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
        workspaces: workspacesData,
        pendingInvitations: pendingInvitationItems,
      };
    }
  }

  async getOrganizationsBySector(sectorName: string): Promise<Organization[]> {
    const organizations = await this.prisma.organization.findMany({
      where: {
        sector: sectorName,
        allowedDomains: {
          equals: [],
        },
      },
      select: {
        id: true,
        name: true,
        slug: true,
        sector: true,
        url: true,
        ownerId: true,
        isVerified: true,
        updatedAt: true,
        createdAt: true,
        workspaces: true,
        allowedDomains: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!organizations.length) {
      throw new HttpException(
        'No organizations found for the specified sector',
        HttpStatus.NOT_FOUND,
      );
    }
    return organizations;
  }

  async getOnboardingKBDocs() {
    return this.prisma.document.findMany({
      where: { workspaceId: null, status: DocumentStatus.PROCESSED },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getOrganizationsByApiKeys(apiKeys: string[]): Promise<Organization[]> {
    if (!apiKeys || apiKeys.length === 0) {
      throw new HttpException('API keys array is required', HttpStatus.BAD_REQUEST);
    }

    // Find all API keys and get their workspaces
    const apiKeyRecords = await this.prisma.workspaceApiKey.findMany({
      where: {
        keyHash: { in: apiKeys },
        isActive: true,
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      },
      select: {
        workspace: {
          select: {
            orgId: true,
          },
        },
      },
    });

    if (!apiKeyRecords.length) {
      throw new HttpException('No valid API keys found', HttpStatus.NOT_FOUND);
    }

    // Extract unique organization IDs
    const orgIds = [...new Set(apiKeyRecords.map((record) => record.workspace.orgId))];

    // Get all organizations using the same select as getOrganizationsBySector
    const organizations = await this.prisma.organization.findMany({
      where: {
        id: { in: orgIds },
      },
      select: {
        id: true,
        name: true,
        slug: true,
        sector: true,
        url: true,
        ownerId: true,
        isVerified: true,
        updatedAt: true,
        createdAt: true,
        workspaces: true,
        allowedDomains: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    return organizations;
  }

  async claimOrganization(id: string, owner: string) {
    const org = await this.prisma.organization.findUnique({
      where: { id },
    });
    if (!org) {
      throw new HttpException('Organization not found', HttpStatus.NOT_FOUND);
    }
    if (org.allowedDomains.length > 0) {
      throw new HttpException('Organization already claimed', HttpStatus.BAD_REQUEST);
    }
    return this.prisma.organization.update({
      where: { id },
      data: { allowedDomains: [owner] },
    });
  }

  async unClaimOrganization(id: string) {
    const org = await this.prisma.organization.findUnique({
      where: { id },
    });
    if (!org) {
      throw new HttpException('Organization not found', HttpStatus.NOT_FOUND);
    }
    if (!org.allowedDomains.length) {
      throw new HttpException('Organization is not claimed', HttpStatus.BAD_REQUEST);
    }
    return this.prisma.organization.update({
      where: { id },
      data: { allowedDomains: [] },
    });
  }

  // ---------------------
  // Onboarding Progress Methods
  // ---------------------

  /**
   * Save or update onboarding progress for a user
   */
  async saveOnboardingProgress(
    userId: string,
    data: {
      currentStep: number;
      formData: Record<string, unknown>;
      organizationId?: string;
      workspaceId?: string;
      documentIds?: string[];
      status?: string;
    },
  ) {
    const existingProgress = await this.prisma.onboardingProgress.findUnique({
      where: { userId },
    });

    if (existingProgress) {
      return this.prisma.onboardingProgress.update({
        where: { userId },
        data: {
          currentStep: data.currentStep,
          formData: data.formData as Prisma.InputJsonValue,
          organizationId: data.organizationId,
          workspaceId: data.workspaceId,
          documentIds: data.documentIds || existingProgress.documentIds,
          status: (data.status as OnboardingStatus) || existingProgress.status,
          updatedAt: new Date(),
        },
      });
    }

    return this.prisma.onboardingProgress.create({
      data: {
        userId,
        currentStep: data.currentStep,
        formData: data.formData as Prisma.InputJsonValue,
        organizationId: data.organizationId,
        workspaceId: data.workspaceId,
        documentIds: data.documentIds || [],
        status: (data.status as OnboardingStatus) || OnboardingStatus.IN_PROGRESS,
      },
    });
  }

  /**
   * Get onboarding progress for a user
   */
  async getOnboardingProgress(userId: string) {
    const progress = await this.prisma.onboardingProgress.findUnique({
      where: { userId },
    });

    if (!progress) return null;
    // Always include workspace slug (if workspaceId exists) even when no documents
    let workspaceSlug: string | null = null;
    if (progress.workspaceId) {
      const ws = await this.prisma.workspace.findUnique({
        where: { id: progress.workspaceId },
        select: { slug: true },
      });
      workspaceSlug = ws?.slug || null;
    }

    const documentIds: string[] = progress.documentIds || [];
    let documents: Array<Record<string, unknown>> = [];
    if (documentIds.length) {
      documents = await this.prisma.document.findMany({
        where: { id: { in: documentIds } },
        select: {
          id: true,
          fileName: true,
          url: true,
          status: true,
          workspaceId: true,
        },
      });
    }

    return { ...progress, workspaceSlug, documents };
  }

  /**
   * Clear onboarding progress for a user
   */
  async clearOnboardingProgress(userId: string) {
    const progress = await this.prisma.onboardingProgress.findUnique({
      where: { userId },
    });

    if (!progress) {
      throw new NotFoundException('No onboarding progress found');
    }

    await this.prisma.onboardingProgress.delete({
      where: { userId },
    });

    return { message: 'Onboarding progress cleared successfully' };
  }

  /**
   * Mark onboarding as completed and finalize the setup
   * Creates organization, workspace, and links documents
   */
  async completeOnboarding(userId: string) {
    const progress = await this.prisma.onboardingProgress.findUnique({
      where: { userId },
    });

    if (!progress) {
      throw new NotFoundException('No onboarding progress found');
    }

    const updated = await this.prisma.onboardingProgress.update({
      where: { userId },
      data: {
        status: 'COMPLETED',
        updatedAt: new Date(),
      },
    });

    return {
      message: 'Onboarding completed successfully',
      updatedProgress: updated,
    };
  }

  /**
   * Internal method to finalize onboarding
   * Creates organization (if doesn't exist), workspace, and links uploaded documents
   * Organization name is derived from email prefix (one org per user)
   * Workspace name is also derived from email prefix (same as organization name)
   */
  async finalizeOnboarding(userId: string, userEmail: string) {
    // Get onboarding progress
    const progress = await this.prisma.onboardingProgress.findUnique({
      where: { userId },
    });

    if (!progress) {
      throw new NotFoundException('No onboarding progress found');
    }

    // Start transaction to create org + workspace atomically
    const transactionResult = await this.prisma.$transaction(async (tx) => {
      let orgId = progress.organizationId;
      let workspaceId = progress.workspaceId;

      // 1. Get or create organization (one org per user based on email)
      if (!orgId) {
        const emailPrefix = userEmail.split('@')[0] || 'user';

        // Check if organization already exists for this user
        let org = await tx.organization.findFirst({
          where: { ownerId: userId },
        });

        // If not, create it
        if (!org) {
          const orgSlug = `${emailPrefix.toLowerCase().replace(/[^a-z0-9]/g, '-')}-${Date.now()}`;
          org = await tx.organization.create({
            data: {
              name: emailPrefix,
              slug: orgSlug,
              sector: 'banking',
              ownerId: userId,
              isVerified: true,
            },
          });

          // Add user as ORG_ADMIN
          await tx.userOrganizationRole.create({
            data: {
              userId,
              orgId: org.id,
              role: 'ORG_ADMIN',
              isActive: true,
            },
          });
        }
        orgId = org.id;
      }

      // 2. Create workspace (always new - user can have multiple workspaces)
      if (!workspaceId) {
        // Use email prefix for workspace name (same as organization)
        const emailPrefix = userEmail.split('@')[0] || 'user';
        const workspaceSlug = `${emailPrefix.toLowerCase().replace(/[^a-z0-9]/g, '-')}-${Date.now()}`;

        const workspace = await tx.workspace.create({
          data: {
            name: emailPrefix,
            slug: workspaceSlug,
            sector: 'banking',
            description: `Workspace for ${userEmail}`,
            orgId,
            ownerId: userId,
            isActive: true,
          },
        });
        workspaceId = workspace.id;

        const rawKey = generateApiKey();
        await tx.workspaceApiKey.create({
          data: {
            workspaceId: workspace.id,
            name: 'Default Key',
            keyHash: rawKey,
            prefix: API_KEY_PREFIX,
            createdBy: userId,
          },
        });

        // Add user as WORKSPACE_ADMIN
        await tx.userWorkspaceRole.create({
          data: {
            userId,
            workspaceId: workspace.id,
            orgId,
            role: 'WORKSPACE_ADMIN',
            isActive: true,
          },
        });

        // Create default workspace settings
        const adminSettings = await tx.settings.findFirst({
          orderBy: { createdAt: 'asc' },
        });

        await tx.workspaceSettings.create({
          data: {
            workspaceId: workspace.id,
            orgId,
            systemPrompt: adminSettings?.workspacePrompt || undefined,
          },
        });
      }

      // 4. Update progress to COMPLETED
      await tx.onboardingProgress.update({
        where: { userId },
        data: {
          organizationId: orgId,
          workspaceId,
          updatedAt: new Date(),
        },
      });

      // Get workspace details for frontend
      const workspace = await tx.workspace.findUnique({
        where: { id: workspaceId },
        select: { slug: true },
      });

      return {
        message: 'Onboarding finalized successfully',
        organizationId: orgId,
        workspaceId,
        workspaceSlug: workspace?.slug,
      };
    });

    return transactionResult;
  }

  /**
   * Create document for onboarding (no workspace required yet)
   * Document will be linked to workspace during finalize
   */
  async createOnboardingDocument(fileName: string, url: string, workspaceId: string) {
    const doc = await this.prisma.document.create({
      data: {
        workspaceId: workspaceId,
        fileName,
        url,
        status: DocumentStatus.PENDING,
      },
    });

    try {
      await this.embeddingService.embedPdfAndStore(workspaceId, url, doc.id, { fileName });
      await this.prisma.document.update({
        where: { id: doc.id },
        data: { status: DocumentStatus.PROCESSED },
      });
    } catch (err) {
      await this.prisma.document.update({
        where: { id: doc.id },
        data: { status: DocumentStatus.FAILED },
      });
      console.error('Embedding failed for', doc.id, err);
    }

    // Return the latest DB record (may have updated status after embedding)
    return await this.prisma.document.findUnique({ where: { id: doc.id } });
  }

  /**
   * Delete an onboarding document (before onboarding completion)
   * Deletes the file from disk and removes the database record
   */
  async deleteOnboardingDocument(documentId: string) {
    // Get the document with workspaceId: null (onboarding phase)
    const doc = await this.prisma.document.findFirst({
      where: {
        id: documentId,
      },
    });

    if (!doc) {
      throw new NotFoundException('Onboarding document not found');
    }

    // Delete file from disk if it exists
    if (doc.url) {
      try {
        await unlink(join(process.cwd(), doc.url));
        // Cleanup empty directories up to uploads root
        const parentDir = dirname(join(process.cwd(), doc.url));
        await cleanupEmptyDirectory(parentDir).catch(() => undefined);
      } catch {
        // File may not exist, continue with database deletion
      }
    }

    // Delete document from database
    await this.prisma.document.delete({
      where: { id: documentId },
    });

    return { message: 'Onboarding document deleted successfully' };
  }
}
