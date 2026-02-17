import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { Injectable, NotFoundException } from '@nestjs/common';
import { UserRole, Workspace } from '@prisma-client';
import { removeWorkspaceUploadDir } from '@common/utils/upload-path.util';
import { PrismaService } from '@prisma/prisma.service';
import { EmbeddingService } from '@modules/embedding/embedding.service';
import { InvitationService } from '@modules/invitation/invitation.service';
import { AddUserDto, UpdateWorkspaceDto } from '@modules/workspace/dto';
import { dirname, join } from 'path';
import { unlink } from 'fs/promises';
import { cleanupEmptyDirectory } from 'src/common/utils/multipart-upload.util';
import { OPENAI_CHAT_MODELS, OPENAI_EMBEDDING_MODELS, PROVIDERS } from '@common/constants/models';
import { API_KEY_PREFIX } from '@common/constants/api-key';
import { generateApiKey } from 'src/utils/api-key.util';

@Injectable()
export class WorkspaceService {
  constructor(
    private prisma: PrismaService,
    private invitationService: InvitationService,
    private embeddingService: EmbeddingService,
  ) {}

  async getUserWorkspaces(userId: string) {
    // Get workspaces where user is directly a member
    const userWorkspaces = await this.prisma.workspace.findMany({
      where: {
        users: {
          some: {
            userId,
            isActive: true,
          },
        },
      },
      include: {
        organization: {
          select: { name: true, slug: true },
        },
        users: {
          where: { userId, isActive: true },
          select: { role: true },
        },
        _count: {
          select: { users: true },
        },
      },
    });

    const workspacesWithRole = userWorkspaces.map((workspace) => ({
      ...workspace,
      userRole: workspace.users[0]?.role || null,
      users: undefined,
    }));

    return {
      myWorkspaces: workspacesWithRole,
    };
  }

  async createWorkspace(name: string, description: string, sector: string, ownerId: string) {
    // First, check if user belongs to any organization
    const userOrgMembership = await this.prisma.userOrganizationRole.findFirst({
      where: {
        userId: ownerId,
        isActive: true,
        role: { in: [UserRole.ORG_ADMIN] }, // Only org admins can create workspaces
      },
      include: { organization: true },
    });

    if (!userOrgMembership) {
      throw new BadRequestException(
        'You must be an organization admin to create workspaces. Please create an organization first.',
      );
    }

    // Generate a slug for the team workspace
    const slug = `${name.toLowerCase().replace(/\s+/g, '-')}-${Date.now()}`;

    // Use transaction to ensure workspace and membership are created together
    const result = await this.prisma.$transaction(async (tx) => {
      // Create the workspace linked to the user's organization
      const workspace = await tx.workspace.create({
        data: {
          name,
          description,
          slug,
          sector,
          ownerId,
          orgId: userOrgMembership.orgId, // Link to organization
        },
      });

      // Add the owner as WORKSPACE_ADMIN in workspace_members
      await tx.userWorkspaceRole.create({
        data: {
          workspaceId: workspace.id,
          userId: ownerId,
          role: UserRole.WORKSPACE_ADMIN,
          orgId: userOrgMembership.orgId, // Link to organization
          isActive: true, // Explicitly set isActive
        },
      });

      const adminSettings = await tx.settings.findFirst({
        orderBy: { createdAt: 'asc' },
      });

      // Create default WorkspaceSettings
      await tx.workspaceSettings.create({
        data: {
          workspaceId: workspace.id,
          orgId: userOrgMembership.orgId, // Link to organization
          systemPrompt: adminSettings?.workspacePrompt ? adminSettings.workspacePrompt : undefined,
        },
      });

      const rawKey = generateApiKey();

      await tx.workspaceApiKey.create({
        data: {
          workspaceId: workspace.id,
          name: 'Default Key',
          keyHash: rawKey,
          prefix: API_KEY_PREFIX,
          createdBy: ownerId,
        },
      });

      return workspace;
    });

    console.log('Workspace created with user membership:', {
      workspaceId: result.id,
      slug: result.slug,
      ownerId,
      orgId: userOrgMembership.orgId,
    });

    return result;
  }

  async ensureWorkspaceAdminAccess(workspaceId: string, userId: string) {
    const workspace = await this.prisma.workspace.findUnique({
      where: { id: workspaceId },
    });

    if (!workspace) {
      throw new NotFoundException('Workspace not found');
    }

    if (workspace.ownerId === userId) {
      return workspace;
    }

    const workspaceAdmin = await this.prisma.userWorkspaceRole.findFirst({
      where: {
        workspaceId,
        userId,
        role: UserRole.WORKSPACE_ADMIN,
      },
    });

    if (workspaceAdmin) {
      return workspace;
    }

    const orgAdmin = await this.prisma.userOrganizationRole.findFirst({
      where: {
        orgId: workspace.orgId,
        userId,
        isActive: true,
        role: UserRole.ORG_ADMIN,
      },
    });

    if (!orgAdmin) {
      throw new ForbiddenException('Only workspace or organization admins can perform this action');
    }

    return workspace;
  }

  async updateWorkspace(workspaceId: string, dto: UpdateWorkspaceDto) {
    const workspace = await this.prisma.workspace.findUnique({
      where: { id: workspaceId },
    });

    if (!workspace) {
      throw new NotFoundException('Workspace not found');
    }

    const data: Partial<{
      name: string;
      slug: string;
      sector: string;
      description: string;
      botName: string;
      url: string;
    }> = {};

    if (dto.name && dto.name !== workspace.name) {
      const slug = dto.name.toLowerCase().replace(/\s+/g, '-');
      data.name = dto.name;
      data.slug = `${slug}-${Date.now()}`;
    }

    Object.assign(data, {
      ...(dto.sector !== undefined && { sector: dto.sector }),
      ...(dto.description !== undefined && { description: dto.description }),
      ...(dto.botName !== undefined && { botName: dto.botName }),
      ...(dto.url !== undefined && { url: dto.url }),
    });

    // If sector is being changed, update workspace and clear KB links for this workspace in a transaction
    if (dto.sector !== undefined && dto.sector !== workspace.sector) {
      return await this.prisma.$transaction(async (tx) => {
        const updated = await tx.workspace.update({
          where: { id: workspaceId },
          data,
        });
        await tx.kBToDocument.deleteMany({ where: { workspaceId } });
        return updated;
      });
    }

    return this.prisma.workspace.update({
      where: { id: workspaceId },
      data,
    });
  }

  async removeWorkspaceImage(workspaceId: string) {
    const workspace = await this.prisma.workspace.findUnique({
      where: { id: workspaceId },
    });

    if (!workspace) {
      throw new NotFoundException('Workspace not found');
    }

    const url = workspace.url;
    if (!url) {
      // Nothing to remove
      return workspace;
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
    const updated = await this.prisma.workspace.update({
      where: { id: workspaceId },
      data: { url: null },
    });

    return updated;
  }

  async addUser(workspaceId: string, inviterId: string, dto: AddUserDto) {
    const workspace = await this.prisma.workspace.findUnique({
      where: { id: workspaceId },
      include: { organization: true },
    });

    if (!workspace) {
      throw new BadRequestException('Workspace not found');
    }

    if (!workspace.orgId) {
      throw new ForbiddenException('Cannot add members to a workspace');
    }

    // Only WORKSPACE_ADMIN can invite members
    const inviterRole = await this.prisma.userWorkspaceRole.findFirst({
      where: { workspaceId, userId: inviterId },
    });

    if (!inviterRole || inviterRole.role !== UserRole.WORKSPACE_ADMIN) {
      throw new ForbiddenException('Only WORKSPACE_ADMIN can add members to this workspace.');
    }

    // 2. Check if user exists in the system
    const users = await this.prisma.$queryRawUnsafe<{ id: string; email: string }[]>(
      `SELECT id, email FROM auth.users WHERE email = $1 LIMIT 1`,
      dto.email,
    );

    const existingUser = users[0];

    const roleMap: Record<string, UserRole> = {
      admin: UserRole.WORKSPACE_ADMIN,
      member: UserRole.WORKSPACE_MEMBER,
      viewer: UserRole.WORKSPACE_VIEWER,
    };

    const mappedRole = roleMap[dto.role.toLowerCase()];
    if (!mappedRole) {
      throw new BadRequestException('Invalid role');
    }

    if (existingUser) {
      const existingMembership = await this.prisma.userWorkspaceRole.findFirst({
        where: { workspaceId, userId: existingUser.id },
      });

      if (existingMembership) {
        throw new BadRequestException('User is already a member of this workspace.');
      }
    }
    const invitation: unknown = await this.invitationService.createInvitation(
      {
        email: dto.email,
        role: mappedRole,
        orgId: workspace.orgId,
        workspaceId: workspaceId,
        message: `You have been invited to join the ${workspace.name} workspace in ${workspace.organization?.name || 'the organization'}.`,
      },
      inviterId,
    );

    return {
      success: true,
      message: 'Invitation sent successfully',
      userAdded: false,
      invitation,
    };
  }

  async getWorkspaceMembers(workspaceId: string) {
    //Fetch workspace members + invitations
    const workspace = await this.prisma.workspace.findUnique({
      where: { id: workspaceId },
      include: {
        users: {
          where: { isActive: true },
          orderBy: { joinedAt: 'asc' },
        },
        invitations: {
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!workspace) {
      throw new BadRequestException('Workspace not found');
    }

    //Collect all user IDs we need emails for
    const memberIds = workspace.users.map((m) => m.userId);
    const inviterIds = workspace.invitations.map((i) => i.invitedBy);
    const allIds = [...new Set([...memberIds, ...inviterIds])]; // remove duplicates

    // Fetch user emails from auth.users
    const usersFromAuth = await this.prisma.$queryRawUnsafe<
      { id: string; email: string; full_name: string | null }[]
    >(
      `SELECT id, email, raw_user_meta_data->>'full_name' AS "full_name"
      FROM auth.users
      WHERE id = ANY($1::uuid[])`,
      allIds,
    );

    const emailMap = Object.fromEntries(
      usersFromAuth.map((u) => [u.id, { email: u.email, full_name: u.full_name }]),
    );

    const members = workspace.users.map((m) => ({
      id: m.id,
      user: {
        email: emailMap[m.userId]?.email || null,
        full_name: emailMap[m.userId]?.full_name || null,
      },
      role: m.role,
      joinedAt: m.joinedAt,
      isActive: m.isActive,
    }));

    const invitations = workspace.invitations
      .filter((i) => i.status === 'PENDING')
      .map((i) => ({
        id: i.id,
        email: i.email,
        workspaceId: i.workspaceId,
        role: i.role,
        invitedBy: {
          id: i.invitedBy,
          email: emailMap[i.invitedBy]?.email || null,
          full_name: emailMap[i.invitedBy]?.full_name || null,
        },
        status: i.status,
        expiresAt: i.expiresAt,
        acceptedAt: i.acceptedAt,
        createdAt: i.createdAt,
      }));

    return { members, invitations };
  }

  async getWorkspaceSetting(workspaceId: string) {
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

  async setSystemPrompt(workspaceId: string, systemPrompt: string) {
    return this.prisma.workspaceSettings.update({
      where: { workspaceId },
      data: { systemPrompt },
    });
  }

  async deleteWorkspace(workspaceId: string, userId: string) {
    const workspace = await this.ensureWorkspaceAdminAccess(workspaceId, userId);
    const orgId = workspace.orgId;
    await this.prisma.$transaction(async (tx) => {
      await tx.workspace.delete({
        where: { id: workspaceId },
      });
      await this.embeddingService._deleteEntireCollection(workspaceId);
      if (orgId) {
        await removeWorkspaceUploadDir(orgId, workspaceId);
      }
    });
    return { message: 'Workspace deleted successfully' };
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

  /**
   * Remove user from workspace
   * Only WORKSPACE_ADMIN can remove users from workspace
   * Cannot remove self or other admins
   */
  async removeUser(workspaceId: string, requesterId: string, removeUserDto: { email: string }) {
    // Verify requester is WORKSPACE_ADMIN
    const requesterRole = await this.prisma.userWorkspaceRole.findUnique({
      where: {
        userId_workspaceId: {
          userId: requesterId,
          workspaceId,
        },
      },
    });

    if (!requesterRole || requesterRole.role !== 'WORKSPACE_ADMIN') {
      throw new BadRequestException('Only workspace admins can remove users from workspace');
    }

    // Find user to remove
    const userToRemove = await this.prisma.$queryRawUnsafe<{ id: string; email: string }[]>(
      `SELECT id, email FROM auth.users WHERE email = $1 LIMIT 1`,
      removeUserDto.email,
    );

    if (!userToRemove || userToRemove.length === 0) {
      throw new BadRequestException('User not found');
    }

    const userToRemoveData = userToRemove[0];

    // Check if user is in the workspace
    const workspaceMember = await this.prisma.userWorkspaceRole.findUnique({
      where: {
        userId_workspaceId: {
          userId: userToRemoveData.id,
          workspaceId,
        },
      },
    });

    if (!workspaceMember) {
      throw new BadRequestException('User is not a member of this workspace');
    }

    // Prevent self-removal
    if (userToRemoveData.id === requesterId) {
      throw new BadRequestException('Cannot remove yourself from workspace');
    }

    // Prevent removing other workspace admins
    if (workspaceMember.role === 'WORKSPACE_ADMIN') {
      throw new BadRequestException('Cannot remove workspace admin');
    }

    // Remove user from workspace
    await this.prisma.userWorkspaceRole.delete({
      where: {
        userId_workspaceId: {
          userId: userToRemoveData.id,
          workspaceId,
        },
      },
    });

    return {
      success: true,
      message: 'User removed from workspace successfully',
    };
  }

  async getWorkspaceSettings(workspaceId: string) {
    const workspace = await this.prisma.workspace.findUnique({
      where: { slug: workspaceId },
    });
    if (!workspace) {
      throw new NotFoundException('Workspace not found for provided slug');
    }
    const workspaceSettings = await this.prisma.workspaceSettings.findUnique({
      where: { workspaceId: workspace.id },
    });
    return workspaceSettings;
  }

  async updateWorkspaceSettings(
    tenantId: string,
    data: {
      provider: string;
      systemPrompt?: string;
      embeddingModel: string;
      llmModel: string;
      temperature?: number;
      apiKey?: string;
    },
  ) {
    const workSpace = await this.prisma.workspace.findUnique({
      where: { slug: tenantId },
    });

    if (!workSpace) {
      throw new NotFoundException('Workspace not found for provided slug');
    }

    const workspaceSetting = await this.prisma.workspaceSettings.findUnique({
      where: { workspaceId: workSpace.id },
    });

    if (!workspaceSetting) {
      throw new NotFoundException('Workspace settings not found');
    }

    if (workspaceSetting.workspaceId !== workSpace.id) {
      throw new ForbiddenException('Workspace settings do not belong to the specified workspace');
    }
    const updateData = { ...data };
    if (data.provider === PROVIDERS.OPENAI) {
      if (!OPENAI_CHAT_MODELS.includes(data.llmModel)) {
        throw new BadRequestException(
          `Invalid llmModel for OpenAI: ${data.llmModel} is not supported`,
        );
      }
      if (!OPENAI_EMBEDDING_MODELS.includes(data.embeddingModel)) {
        throw new BadRequestException(
          `Invalid embeddingModel for OpenAI: ${data.embeddingModel} is not supported`,
        );
      }
    } else if (data.provider === PROVIDERS.OLLAMA) {
      updateData.apiKey = '';
    }

    const updatedSettings = await this.prisma.workspaceSettings.update({
      where: { id: workspaceSetting.id },
      data: updateData,
    });

    return updatedSettings;
  }

  async updateBotName(tenantId: string, botName: string): Promise<Workspace> {
    const workspace = await this.prisma.workspace.findUnique({
      where: { slug: tenantId },
    });

    if (!workspace) {
      throw new NotFoundException('Workspace not found');
    }

    const updated = await this.prisma.workspace.update({
      where: { id: workspace.id },
      data: { botName },
    });

    return updated;
  }
}
