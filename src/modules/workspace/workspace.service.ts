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
    const personal = await this.prisma.workspace.findFirst({
      where: { isPersonal: true, ownerId: userId },
    });
    // Team workspaces
    const teams = await this.prisma.workspace.findMany({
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
    // Create the workspace first
    const workspace = await this.prisma.workspace.create({
      data: {
        name,
        description,
        slug,
        isPersonal: false,
        ownerId,
      },
    });
    // Add the owner as ADMIN in userWorkspaceRole
    await this.prisma.userWorkspaceRole.create({
      data: {
        workspaceId: workspace.id,
        userId: ownerId,
        role: UserRole.OWNER,
      },
    });

    // Create default WorkspaceSettings
    await this.prisma.workspaceSettings.create({
      data: {
        workspaceId: workspace.id,
      },
    });
    return workspace;
  }

   async createWorkspaceAdmin(name: string, description: string, ownerId: string, orgId: string) {
    // Generate a slug for the team workspace
    const slug = `${name.toLowerCase().replace(/\s+/g, '-')}-${Date.now()}`;
    // Create the workspace first
    const workspace = await this.prisma.workspace.create({
      data: {
        name,
        description,
        slug,
        isPersonal: false,
        ownerId,
        orgId,
      },
    });
    // Add the owner as ADMIN in userWorkspaceRole
    await this.prisma.userWorkspaceRole.create({
      data: {
        workspaceId: workspace.id,
        userId: ownerId,
        role: UserRole.OWNER,
        orgId: orgId,
      },
    });

    // Create default WorkspaceSettings
    await this.prisma.workspaceSettings.create({
      data: {
        workspaceId: workspace.id,
        orgId: orgId,
      },
    });
    return workspace;
  }

  async addUser(
    workspaceId: string,
    inviterId: string,
    dto: { email: string; role: 'owner' | 'admin' | 'member' | 'viewer' },
  ) {
    // 1. Fetch org and inviter's membership/role
    const workspace = await this.prisma.workspace.findUnique({
      where: { id: workspaceId },
    });
    if (!workspace) throw new BadRequestException('Organization not found');
    if (workspace.isPersonal)
      throw new ForbiddenException(
        'Cannot add members to a personal workspace',
      );

    // OWNER-only check
    const inviterRole = await this.prisma.userWorkspaceRole.findFirst({
      where: { workspaceId, userId: inviterId },
    });
    if (!inviterRole || inviterRole.role.toLowerCase() !== 'owner') {
      throw new ForbiddenException(
        'Only OWNER can add members to this workspace.',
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
    const existingMembership = await this.prisma.userWorkspaceRole.findFirst(
      {
        where: { workspaceId, userId: user.id },
      },
    );
    if (existingMembership) {
      throw new BadRequestException(
        'User is already a member of this workspace.',
      );
    }

    // 4. Add user to workspace
    return this.prisma.userWorkspaceRole.create({
      data: {
        workspaceId,
        userId: user.id,
        role: dto.role.toUpperCase() as UserRole,
      },
    });
  }s

  async getOrgSetting(workspaceId: string) {
    // Only allow for non-personal orgs
    const workspace = await this.prisma.workspace.findUnique({
      where: { id: workspaceId },
    });
    if (!workspace) throw new BadRequestException('Workspace not found');
    return this.prisma.workspaceSettings.findUnique({
      where: { workspaceId },
      omit: {
        id: true,
        workspaceId: true,
      },
    });
  }

  async getOrgMembers(workspaceId: string) {
    // Only allow for non-personal orgs
    const org = await this.prisma.workspace.findUnique({
      where: { id: workspaceId },
    });
    if (!org) throw new BadRequestException('Organization not found');
    if (org.isPersonal)
      throw new ForbiddenException('Demo workspace has no members list');

    // Get all members for this org
    const roles = await this.prisma.userWorkspaceRole.findMany({
      where: { workspaceId },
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

  async setSystemPrompt(workspaceId: string, systemPrompt: string) {
    return this.prisma.workspaceSettings.update({
      where: { workspaceId },
      data: { systemPrompt },
    });
  }

  async setModel(
    workspaceId: string,
    embeddingModel: string,
    llmModel: string,
    temperature: number,
  ) {
    return this.prisma.workspaceSettings.update({
      where: { workspaceId },
      data: { embeddingModel, llmModel, temperature },
      omit: {
        id: true,
        workspaceId: true,
      },
    });
  }
}
