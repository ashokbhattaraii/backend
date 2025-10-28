import {
  Injectable,
  BadRequestException,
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
}
