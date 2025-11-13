import {
  Injectable,
  ForbiddenException,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { UserRole } from '@prisma/client';
import { AddUserDto } from './dto';
import { InvitationService } from '../invitation/invitation.service';

@Injectable()
export class WorkspaceService {
  constructor(
    private prisma: PrismaService,
    private invitationService: InvitationService,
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
          select: { id: true, name: true, slug: true },
        },
        users: {
          where: { userId },
          select: { role: true, joinedAt: true },
        },
        _count: {
          select: { users: true },
        },
      },
    });

    // Get organizations where user is a member to see available workspaces
    const orgMemberships = await this.prisma.userOrganizationRole.findMany({
      where: { userId, isActive: true },
      include: {
        organization: {
          select: { id: true, name: true, slug: true },
        },
      },
    });

    return {
      myWorkspaces: userWorkspaces,
      organizations: orgMemberships,
    };
  }

  async createWorkspace(name: string, description: string, ownerId: string) {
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

    // Create the workspace linked to the user's organization
    const workspace = await this.prisma.workspace.create({
      data: {
        name,
        description,
        slug,
        ownerId,
        orgId: userOrgMembership.orgId, // Link to organization
      },
    });

    // Add the owner as WORKSPACE_ADMIN in workspace_members
    await this.prisma.userWorkspaceRole.create({
      data: {
        workspaceId: workspace.id,
        userId: ownerId,
        role: UserRole.WORKSPACE_ADMIN,
        orgId: userOrgMembership.orgId, // Link to organization
      },
    });

    // Create default WorkspaceSettings
    await this.prisma.workspaceSettings.create({
      data: {
        workspaceId: workspace.id,
        orgId: userOrgMembership.orgId, // Link to organization
      },
    });

    return workspace;
  }

  async addUser(workspaceId: string, inviterId: string, dto: AddUserDto) {
    // 1. Fetch workspace and verify permissions
    const workspace = await this.prisma.workspace.findUnique({
      where: { id: workspaceId },
      include: { organization: true },
    });

    if (!workspace) {
      throw new BadRequestException('Workspace not found');
    }

    if (!workspace.orgId) {
      throw new ForbiddenException(
        'Cannot add members to a personal workspace',
      );
    }

    // Only WORKSPACE_ADMIN can invite members
    const inviterRole = await this.prisma.userWorkspaceRole.findFirst({
      where: { workspaceId, userId: inviterId },
    });

    if (!inviterRole || inviterRole.role !== UserRole.WORKSPACE_ADMIN) {
      throw new ForbiddenException(
        'Only WORKSPACE_ADMIN can add members to this workspace.',
      );
    }

    // 2. Check if user exists in the system
    const users = await this.prisma.$queryRawUnsafe<
      { id: string; email: string }[]
    >(`SELECT id, email FROM auth.users WHERE email = $1 LIMIT 1`, dto.email);

    const existingUser = users[0];

    if (existingUser) {
      // User exists - check if already a member and add directly
      const existingMembership = await this.prisma.userWorkspaceRole.findFirst({
        where: { workspaceId, userId: existingUser.id },
      });

      if (existingMembership) {
        throw new BadRequestException(
          'User is already a member of this workspace.',
        );
      }

      // Map role and add user directly to workspace
      const roleMap: Record<string, UserRole> = {
        admin: UserRole.WORKSPACE_ADMIN,
        member: UserRole.WORKSPACE_MEMBER,
        viewer: UserRole.WORKSPACE_VIEWER,
      };

      const mappedRole = roleMap[dto.role.toLowerCase()];
      if (!mappedRole) {
        throw new BadRequestException('Invalid role');
      }

      // Add user to workspace
      const workspaceRole = await this.prisma.userWorkspaceRole.create({
        data: {
          workspaceId,
          userId: existingUser.id,
          role: mappedRole,
          orgId: workspace.orgId,
        },
      });

      return {
        success: true,
        message: 'User added to workspace successfully',
        userAdded: true,
        workspaceRole,
      };
    } else {
      // User doesn't exist - send invitation
      const roleMap: Record<string, UserRole> = {
        admin: UserRole.WORKSPACE_ADMIN,
        member: UserRole.WORKSPACE_MEMBER,
        viewer: UserRole.WORKSPACE_VIEWER,
      };

      const mappedRole = roleMap[dto.role.toLowerCase()];
      if (!mappedRole) {
        throw new BadRequestException('Invalid role');
      }

      // Create invitation using the existing invitation service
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
      { id: string; email: string; fullName: string | null }[]
    >(
      `SELECT id, email, raw_user_meta_data->>'fullName' AS "fullName"
      FROM auth.users
      WHERE id = ANY($1::uuid[])`,
      allIds,
    );

    const emailMap = Object.fromEntries(
      usersFromAuth.map((u) => [u.id, { email: u.email, fullName: u.fullName }]),
    );

    const members = workspace.users.map((m) => ({
      id: m.id,
      user: {
        email: emailMap[m.userId]?.email || null,
        fullName: emailMap[m.userId]?.fullName || null,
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
          fullName: emailMap[i.invitedBy]?.fullName || null,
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
  async removeUser(
    workspaceId: string,
    requesterId: string,
    removeUserDto: { email: string },
  ) {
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
      throw new BadRequestException(
        'Only workspace admins can remove users from workspace',
      );
    }

    // Find user to remove
    const userToRemove = await this.prisma.$queryRawUnsafe<
      { id: string; email: string }[]
    >(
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
      systemPrompt?: string;
      embeddingModel?: string;
      llmModel?: string;
      temperature?: number;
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
    if (!workSpace || workspaceSetting.workspaceId !== workSpace.id) {
      throw new ForbiddenException(
        'Workspace settings do not belong to the specified workspace',
      );
    }
    const updatedSettings = await this.prisma.workspaceSettings.update({
      where: { id: workspaceSetting.id },
      data,
    });
    return updatedSettings;
  }
}
