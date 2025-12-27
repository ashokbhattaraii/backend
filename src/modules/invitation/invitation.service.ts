import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '@prisma/prisma.service';
import { EmailService } from '@services/email/email.service';
import { CreateInvitationDto, AcceptInvitationDto } from './dto';
import { InvitationIdentifierDto } from './dto/invitation-identifier.dto';
import { InvitationStatus } from '@prisma-client';
import { InvitationEmailData } from '@services/email/email.interface';
import * as crypto from 'crypto';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InvitationCreatedEvent } from './events/invitation-created.event';
import {
  CreateInvitationResponse,
  ListInvitationItem,
  AcceptInvitationResponse,
  CheckPendingInvitationItem,
  ResendInvitationResponse,
  RevokeInvitationResponse,
  ListInvitationsResponse,
  InvitationWithRelations,
  Invitation,
} from './invitation.interface';

@Injectable()
export class InvitationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly emailService: EmailService,
    private eventEmitter: EventEmitter2,
  ) {}

  /**
   * Generate a secure random token for invitations
   */
  private generateInvitationToken(): string {
    return crypto.randomBytes(32).toString('hex');
  }

  /**
   * Create a new invitation
   */
  async createInvitation(
    dto: CreateInvitationDto,
    invitedBy: string,
  ): Promise<CreateInvitationResponse> {
    // Check if there's already a pending invitation
    const existingInvitation = await this.prisma.invitation.findFirst({
      where: {
        email: dto.email,
        orgId: dto.orgId,
        workspaceId: dto?.workspaceId ?? '',
        status: 'PENDING',
        expiresAt: { gt: new Date() },
      },
    });

    if (existingInvitation) {
      throw new ConflictException('A pending invitation already exists for this email');
    }

    // Verify the inviter has permission to invite to this organization
    // If workspace is specified, check for WORKSPACE_ADMIN role
    // Otherwise, check for ORG_ADMIN role
    if (dto.workspaceId) {
      // For workspace invitations, check WORKSPACE_ADMIN permission
      const workspaceRole = await this.prisma.userWorkspaceRole.findFirst({
        where: {
          userId: invitedBy,
          workspaceId: dto.workspaceId,
          role: { in: ['WORKSPACE_ADMIN'] },
        },
      });

      if (!workspaceRole) {
        throw new BadRequestException(
          'You do not have permission to invite users to this workspace',
        );
      }
    } else {
      // For organization invitations, check ORG_ADMIN permission
      const inviterMembership = await this.prisma.userOrganizationRole.findFirst({
        where: {
          userId: invitedBy,
          orgId: dto.orgId,
          role: { in: ['ORG_ADMIN'] },
          isActive: true,
        },
      });

      if (!inviterMembership) {
        throw new BadRequestException(
          'You do not have permission to invite users to this organization',
        );
      }
    }

    // If workspace is specified, verify it belongs to the organization
    if (dto.workspaceId) {
      const workspace = await this.prisma.workspace.findFirst({
        where: {
          id: dto.workspaceId,
          orgId: dto.orgId,
        },
      });

      if (!workspace) {
        throw new BadRequestException('Workspace does not belong to this organization');
      }
    }

    // Create the invitation
    const token = this.generateInvitationToken();
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

    const invitation = await this.prisma.invitation.create({
      data: {
        email: dto.email,
        token,
        role: dto.role,
        orgId: dto.orgId,
        workspaceId: dto.workspaceId,
        invitedBy,
        expiresAt,
        message: dto.message,
      },
      include: {
        organization: {
          select: { name: true, slug: true },
        },
        workspace: {
          select: { name: true, slug: true },
        },
      },
    });

    // Send email notification
    // await this.sendInvitationEmail(invitation);
    this.eventEmitter.emit('invitation.created', new InvitationCreatedEvent(invitation));

    return {
      id: invitation.id,
      email: invitation.email,
      role: invitation.role,
      organization: invitation.organization,
      workspace: invitation.workspace,
      expiresAt: invitation.expiresAt,
      status: invitation.status,
    };
  }

  /**
   * List pending invitations for an organization
   */
  async listInvitations(organizationId: string, userId: string): Promise<ListInvitationItem[]> {
    // Verify user has permission to view invitations
    const membership = await this.prisma.userOrganizationRole.findFirst({
      where: {
        userId,
        orgId: organizationId,
        role: { in: ['ORG_ADMIN'] },
        isActive: true,
      },
    });

    if (!membership) {
      throw new BadRequestException(
        'You do not have permission to view invitations for this organization',
      );
    }

    const invitations = await this.prisma.invitation.findMany({
      where: {
        orgId: organizationId,
        status: 'PENDING',
      },
      include: {
        workspace: {
          select: { name: true, slug: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return invitations.map((invitation) => ({
      id: invitation.id,
      email: invitation.email,
      role: invitation.role,
      workspace: invitation.workspace,
      createdAt: invitation.createdAt,
      expiresAt: invitation.expiresAt,
    }));
  }

  /**
   * Accept an invitation
   */
  async acceptInvitation(
    dto: AcceptInvitationDto,
    userId: string,
  ): Promise<AcceptInvitationResponse> {
    // Find the invitation
    const invitation = await this.prisma.invitation.findFirst({
      where: {
        token: dto.token,
        status: 'PENDING',
        expiresAt: { gt: new Date() },
      },
      include: {
        organization: true,
        workspace: true,
      },
    });

    if (!invitation) {
      throw new NotFoundException('Invalid or expired invitation token');
    }

    // Get user email to verify it matches invitation email
    const userDetails = await this.prisma.$queryRawUnsafe<{ email: string }[]>(
      `SELECT email FROM auth.users WHERE id = $1::uuid`,
      userId,
    );

    if (!userDetails.length || !userDetails[0].email) {
      throw new BadRequestException('User not found or invalid');
    }

    const userEmail = userDetails[0].email;

    // Compare emails as per PRD requirement
    if (userEmail.toLowerCase() !== invitation.email.toLowerCase()) {
      throw new BadRequestException(
        'Email mismatch: invitation email does not match your account email',
      );
    }

    // Check if user is already a member of the organization
    const existingOrgMember = await this.prisma.userOrganizationRole.findFirst({
      where: {
        userId,
        orgId: invitation.orgId!,
        isActive: true,
      },
    });

    // If invitation is for a workspace, check if user is already in that workspace
    if (invitation.workspaceId) {
      const existingWorkspaceMember = await this.prisma.userWorkspaceRole.findFirst({
        where: {
          userId,
          workspaceId: invitation.workspaceId,
          isActive: true,
        },
      });

      if (existingWorkspaceMember) {
        // Mark invitation as accepted
        await this.prisma.invitation.update({
          where: { id: invitation.id },
          data: { status: 'ACCEPTED', acceptedAt: new Date() },
        });

        throw new ConflictException('You are already a member of this workspace');
      }
    } else if (existingOrgMember) {
      // If invitation is only for organization (no workspace) and user is already a member
      await this.prisma.invitation.update({
        where: { id: invitation.id },
        data: { status: 'ACCEPTED', acceptedAt: new Date() },
      });

      throw new ConflictException('You are already a member of this organization');
    }

    return await this.prisma.$transaction(async (prisma) => {
      // Mark invitation as accepted
      await prisma.invitation.update({
        where: { id: invitation.id },
        data: { status: 'ACCEPTED', acceptedAt: new Date() },
      });

      let orgMembership = existingOrgMember;

      // Add user to organization if not already a member
      if (!existingOrgMember) {
        orgMembership = await prisma.userOrganizationRole.create({
          data: {
            userId,
            orgId: invitation.orgId!,
            role: invitation.role,
            joinedAt: new Date(),
          },
        });
      }

      // If workspace is specified, add user to workspace
      if (invitation.workspaceId) {
        await prisma.userWorkspaceRole.create({
          data: {
            userId,
            workspaceId: invitation.workspaceId,
            orgId: invitation.orgId,
            role: invitation.role,
            joinedAt: new Date(),
          },
        });
      }

      // orgMembership should never be null at this point, but TypeScript doesn't know that
      if (!orgMembership) {
        throw new BadRequestException('Failed to create organization membership');
      }

      return {
        message: 'Invitation accepted successfully',
        organization: invitation.organization,
        workspace: invitation.workspace,
        role: invitation.role,
        membership: orgMembership,
      };
    });
  }

  /**
   * Cancel/revoke an invitation
   */
  async cancelInvitation(invitationId: string, userId: string): Promise<RevokeInvitationResponse> {
    const invitation = await this.prisma.invitation.findUnique({
      where: { id: invitationId },
      include: { organization: true },
    });

    if (!invitation) {
      throw new NotFoundException('Invitation not found');
    }

    // Verify user has permission to cancel
    const membership = await this.prisma.userOrganizationRole.findFirst({
      where: {
        userId,
        orgId: invitation.orgId!,
        role: { in: ['ORG_ADMIN'] },
        isActive: true,
      },
    });

    if (!membership && invitation.invitedBy !== userId) {
      throw new BadRequestException('You do not have permission to cancel this invitation');
    }

    await this.prisma.invitation.update({
      where: { id: invitationId },
      data: { status: 'CANCELLED' },
    });

    return { message: 'Invitation cancelled successfully' };
  }

  /**
   * Check for pending invitations for a user (used during signup/login)
   */
  async checkPendingInvitations(email: string): Promise<CheckPendingInvitationItem[]> {
    const invitations = await this.prisma.invitation.findMany({
      where: {
        email,
        status: 'PENDING',
        expiresAt: { gt: new Date() },
      },
      include: {
        organization: {
          select: { name: true, slug: true },
        },
        workspace: {
          select: { name: true, slug: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return invitations.map((invitation) => ({
      token: invitation.token,
      organization: invitation.organization,
      workspace: invitation.workspace,
      role: invitation.role,
      message: invitation.message,
      expiresAt: invitation.expiresAt,
    }));
  }

  /**
   * Send invitation email to the invited user
   */
  private async sendInvitationEmail(invitation: InvitationWithRelations): Promise<void> {
    try {
      // Get inviter details from auth.users table
      const inviterDetails = await this.prisma.$queryRawUnsafe<
        { full_name: string; email: string }[]
      >(
        `SELECT raw_user_meta_data->>'full_name' AS full_name, email FROM auth.users WHERE id = $1::uuid`,
        invitation.invitedBy,
      );

      const inviterName = inviterDetails[0]?.full_name || 'Team Admin';

      const emailData: InvitationEmailData = {
        email: invitation.email as string,
        token: invitation.token as string,
        organizationName: (invitation.organization?.name as string) || 'Unknown Organization',
        workspaceName: invitation.workspace?.name as string | undefined,
        role: invitation.role as string,
        inviterName,
        message: invitation.message as string | undefined,
        expiresAt: invitation.expiresAt as Date,
      };

      const emailSent = await this.emailService.sendInvitationEmail(emailData);

      if (!emailSent) {
        // Log the error but don't fail the invitation creation
        console.warn(`Failed to send invitation email to ${invitation.email}`);
      }
    } catch (error) {
      // Log the error but don't fail the invitation creation
      console.error('Error sending invitation email:', error);
    }
  }

  /**
   * Resend invitation
   */
  async resendInvitation(
    dto: InvitationIdentifierDto,
    userId: string,
  ): Promise<ResendInvitationResponse> {
    let invitation: InvitationWithRelations | null = null;

    if (dto.invitationId) {
      invitation = await this.prisma.invitation.findUnique({
        where: { id: dto.invitationId },
        include: {
          organization: { select: { name: true, slug: true } },
          workspace: { select: { name: true, slug: true } },
        },
      });
    } else if (dto.email && dto.orgId) {
      const where: {
        email: string;
        orgId: string;
        status: InvitationStatus;
        workspaceId?: string;
      } = {
        email: dto.email,
        orgId: dto.orgId,
        status: 'PENDING',
      };
      if (dto.workspaceId) {
        where.workspaceId = dto.workspaceId;
      }

      invitation = await this.prisma.invitation.findFirst({
        where,
        include: {
          organization: { select: { name: true, slug: true } },
          workspace: { select: { name: true, slug: true } },
        },
      });
    }

    if (!invitation) {
      throw new NotFoundException('Invitation not found');
    }

    if (invitation.status !== 'PENDING') {
      throw new BadRequestException('Can only resend pending invitations');
    }

    // Verify user has permission
    // Check org admin
    const orgMembership = await this.prisma.userOrganizationRole.findFirst({
      where: {
        userId,
        orgId: invitation.orgId!,
        role: 'ORG_ADMIN',
        isActive: true,
      },
    });
    // Check workspace admin
    const wsMembership = await this.prisma.userWorkspaceRole.findFirst({
      where: {
        userId,
        workspaceId: invitation.workspaceId!,
        role: 'WORKSPACE_ADMIN',
        isActive: true,
      },
    });

    if (!orgMembership && !wsMembership) {
      throw new BadRequestException('You do not have permission to resend this invitation');
    }

    // Generate new token and extend expiry
    const newToken = this.generateInvitationToken();
    const newExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

    const updatedInvitation = await this.prisma.invitation.update({
      where: { id: invitation.id },
      data: {
        token: newToken,
        expiresAt: newExpiresAt,
      },
      include: {
        organization: { select: { name: true, slug: true } },
        workspace: { select: { name: true, slug: true } },
      },
    });

    // Send email
    // await this.sendInvitationEmail(updatedInvitation);
    this.eventEmitter.emit('invitation.created', new InvitationCreatedEvent(updatedInvitation));

    return {
      message: 'Invitation resent successfully',
      expiresAt: newExpiresAt,
      emailSent: true,
    };
  }

  /**
   * Revoke invitation
   */
  async revokeInvitation(
    dto: InvitationIdentifierDto,
    userId: string,
  ): Promise<RevokeInvitationResponse> {
    let invitation: Invitation | null = null;

    if (dto.invitationId) {
      invitation = await this.prisma.invitation.findUnique({
        where: { id: dto.invitationId },
      });
    } else if (dto.email && dto.orgId) {
      const where: {
        email: string;
        orgId: string;
        status: InvitationStatus;
        workspaceId?: string;
      } = {
        email: dto.email,
        orgId: dto.orgId,
        status: 'PENDING',
      };
      if (dto.workspaceId) {
        where.workspaceId = dto.workspaceId;
      }

      invitation = await this.prisma.invitation.findFirst({
        where,
      });
    }

    if (!invitation) {
      throw new NotFoundException('Invitation not found');
    }

    if (invitation.status !== 'PENDING') {
      throw new BadRequestException('Can only revoke pending invitations');
    }

    // Verify user has permission
    // Check org admin
    const orgMembership = await this.prisma.userOrganizationRole.findFirst({
      where: {
        userId,
        orgId: invitation.orgId!,
        role: 'ORG_ADMIN',
        isActive: true,
      },
    });
    // Check workspace admin
    const wsMembership = await this.prisma.userWorkspaceRole.findFirst({
      where: {
        userId,
        workspaceId: invitation.workspaceId!,
        role: 'WORKSPACE_ADMIN',
        isActive: true,
      },
    });

    if (!orgMembership && !wsMembership) {
      throw new BadRequestException('You do not have permission to resend this invitation');
    }

    await this.prisma.invitation.update({
      where: { id: invitation.id },
      data: { status: InvitationStatus.REVOKED },
    });

    return { message: 'Invitation revoked successfully' };
  }

  /**
   * List invitations with filters (Admin)
   */
  async listInvitationsWithFilters(
    filters: {
      orgId?: string;
      workspaceId?: string;
      status?: InvitationStatus;
      email?: string;
      page?: number;
      limit?: number;
    },
    userId: string,
  ): Promise<ListInvitationsResponse> {
    const page = filters.page || 1;
    const limit = filters.limit || 10;
    const skip = (page - 1) * limit;

    // Build where clause
    const where: {
      orgId?: string | { in: string[] };
      workspaceId?: string;
      status?: InvitationStatus;
      email?: { contains: string; mode: 'insensitive' };
    } = {};

    if (filters.orgId) {
      // Verify user has permission to view invitations for this org
      const membership = await this.prisma.userOrganizationRole.findFirst({
        where: {
          userId,
          orgId: filters.orgId,
          role: { in: ['ORG_ADMIN'] },
          isActive: true,
        },
      });

      if (!membership) {
        throw new BadRequestException(
          'You do not have permission to view invitations for this organization',
        );
      }

      where.orgId = filters.orgId;
    } else {
      // If no orgId specified, get all orgs where user is admin
      const adminMemberships = await this.prisma.userOrganizationRole.findMany({
        where: {
          userId,
          role: { in: ['ORG_ADMIN'] },
          isActive: true,
        },
        select: { orgId: true },
      });

      if (adminMemberships.length === 0) {
        throw new BadRequestException('You do not have permission to view any invitations');
      }

      where.orgId = { in: adminMemberships.map((m) => m.orgId) };
    }

    if (filters.workspaceId) {
      where.workspaceId = filters.workspaceId;
    }

    if (filters.status) {
      where.status = filters.status;
    }

    if (filters.email) {
      where.email = { contains: filters.email, mode: 'insensitive' };
    }

    // Get total count for pagination
    const total = await this.prisma.invitation.count({ where });

    // Get invitations with pagination
    const invitations = await this.prisma.invitation.findMany({
      where,
      include: {
        organization: { select: { id: true, name: true, slug: true } },
        workspace: { select: { id: true, name: true, slug: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
    });

    return {
      data: invitations.map((invitation) => ({
        id: invitation.id,
        email: invitation.email,
        role: invitation.role,
        status: invitation.status,
        message: invitation.message,
        organization: invitation.organization,
        workspace: invitation.workspace,
        createdAt: invitation.createdAt,
        expiresAt: invitation.expiresAt,
        acceptedAt: invitation.acceptedAt,
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
        hasNext: page * limit < total,
        hasPrev: page > 1,
      },
    };
  }
}
