import {
  Injectable,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { UserRole } from '@prisma/client';

@Injectable()
export class WorkspaceService {
  constructor(private prisma: PrismaService) {}

  async getUserWorkspaces(userId: string) {
    // Personal workspace
    const personal = await this.prisma.organization.findFirst({
      where: { isPersonal: true, ownerId: userId },
    });
    // Team workspaces
    const teams = await this.prisma.organization.findMany({
      where: {
        isPersonal: false,
        users: { some: { userId } },
      },
    });
    return {
      personal,
      teams,
    };
  }

  async createWorkspace(name: string, description: string, ownerId: string) {
    // Generate a slug for the team workspace
    const slug = `${name.toLowerCase().replace(/\s+/g, '-')}-${Date.now()}`;
    // Create the organization first
    const org = await this.prisma.organization.create({
      data: {
        name,
        description,
        slug,
        isPersonal: false,
        ownerId,
      },
    });
    // Add the owner as ADMIN in userOrganizationRole
    await this.prisma.userOrganizationRole.create({
      data: {
        orgId: org.id,
        userId: ownerId,
        role: UserRole.OWNER,
      },
    });

    // Create default OrgSettings
    await this.prisma.orgSettings.create({
      data: {
        orgId: org.id,
      },
    });
    return org;
  }

  async addUser(
    orgId: string,
    inviterId: string,
    dto: { email: string; role: 'owner' | 'admin' | 'member' | 'viewer' },
  ) {
    // 1. Fetch org and inviter's membership/role
    const org = await this.prisma.organization.findUnique({
      where: { id: orgId },
    });
    if (!org) throw new BadRequestException('Organization not found');
    if (org.isPersonal)
      throw new ForbiddenException(
        'Cannot add members to a personal workspace',
      );

    // OWNER-only check
    const inviterRole = await this.prisma.userOrganizationRole.findFirst({
      where: { orgId, userId: inviterId },
    });
    if (!inviterRole || inviterRole.role.toLowerCase() !== 'owner') {
      throw new ForbiddenException(
        'Only OWNER can add members to this organization.',
      );
    }

    // 2. Check if user exists by email in Supabase auth.users
    const users = await this.prisma.$queryRawUnsafe<
      { id: string; email: string }[]
    >(`SELECT id, email FROM auth.users WHERE email = $1 LIMIT 1`, dto.email);
    const user = users[0];
    if (!user) {
      throw new BadRequestException('User with this email does not exist.');
    }

    // 3. Prevent duplicate membership
    const existingMembership = await this.prisma.userOrganizationRole.findFirst(
      {
        where: { orgId, userId: user.id },
      },
    );
    if (existingMembership) {
      throw new BadRequestException(
        'User is already a member of this organization',
      );
    }

    // 4. Add user to org
    return this.prisma.userOrganizationRole.create({
      data: {
        orgId,
        userId: user.id,
        role: dto.role.toUpperCase() as UserRole,
      },
    });
  }

  async getOrgSetting(orgId: string) {
    // Only allow for non-personal orgs
    const org = await this.prisma.organization.findUnique({
      where: { id: orgId },
    });
    if (!org) throw new BadRequestException('Organization not found');
    return this.prisma.orgSettings.findUnique({
      where: { orgId },
      omit: {
        id: true,
        orgId: true,
      },
    });
  }

  async getOrgMembers(orgId: string) {
    // Only allow for non-personal orgs
    const org = await this.prisma.organization.findUnique({
      where: { id: orgId },
    });
    if (!org) throw new BadRequestException('Organization not found');
    if (org.isPersonal)
      throw new ForbiddenException('Demo workspace has no members list');

    // Get all members for this org
    const roles = await this.prisma.userOrganizationRole.findMany({
      where: { orgId },
    });

    if (roles.length === 0) return [];

    // Get user details from auth.users
    const userIds = roles.map((r) => r.userId);
    const users = await this.prisma.$queryRawUnsafe<
      { id: string; email: string; name?: string }[]
    >(
      `SELECT id, raw_user_meta_data->>'full_name' AS display_name, email FROM auth.users WHERE id = ANY($1::uuid[])`,
      userIds,
    );

    // Merge user details with roles
    return roles.map((role) => ({
      ...role,
      user: users.find((u) => u.id === role.userId),
    }));
  }

  async setSystemPrompt(orgId: string, systemPrompt: string) {
    return this.prisma.orgSettings.update({
      where: { orgId },
      data: { systemPrompt },
    });
  }

  async setModel(
    orgId: string,
    embeddingModel: string,
    llmModel: string,
    temperature: number,
  ) {
    return this.prisma.orgSettings.update({
      where: { orgId },
      data: { embeddingModel, llmModel, temperature },
      omit: {
        id: true,
        orgId: true,
      },
    });
  }
}
