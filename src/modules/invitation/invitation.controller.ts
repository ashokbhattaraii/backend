import {
  Controller,
  Post,
  Get,
  Delete,
  Body,
  Param,
  Req,
  UseGuards,
  BadRequestException,
  Query,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam } from '@nestjs/swagger';
import { InvitationService } from './invitation.service';
import { RolesGuard } from '../../common/guards/role.guard';
import { Roles } from '../../common/decorators/role.decorator';
import {
  CreateInvitationDto,
  AcceptInvitationDto,
  ResendInvitationDto,
  ListInvitationsDto,
} from './dto';

@ApiTags('Invitations')
@Controller('invitations')
@UseGuards(RolesGuard)
export class InvitationController {
  constructor(private readonly invitationService: InvitationService) {}

  @Post()
  @ApiOperation({
    summary: 'Create a new invitation',
    description: 'Invite a user to join an organization with a specific role',
  })
  @ApiResponse({
    status: 201,
    description: 'Invitation created successfully.',
  })
  @ApiResponse({
    status: 400,
    description: 'Bad request - validation errors or permission denied.',
  })
  @ApiResponse({
    status: 409,
    description: 'User already exists or pending invitation found.',
  })
  async createInvitation(
    @Body() dto: CreateInvitationDto,
    @Req() req: { user: { id: string } },
  ) {
    return this.invitationService.createInvitation(dto, req.user.id);
  }

  @Get('organization/:organizationId')
  @ApiOperation({
    summary: 'List pending invitations for an organization',
    description:
      'Get all pending invitations for a specific organization (legacy endpoint)',
  })
  @ApiParam({
    name: 'organizationId',
    description: 'Organization ID',
    example: 'org-123',
  })
  @ApiResponse({
    status: 200,
    description: 'List of pending invitations.',
  })
  async listInvitationsForOrganization(
    @Param('organizationId') organizationId: string,
    @Req() req: { user: { id: string } },
  ) {
    return this.invitationService.listInvitations(organizationId, req.user.id);
  }

  @Post('accept')
  @ApiOperation({
    summary: 'Accept an invitation',
    description: 'Accept a pending invitation using the invitation token',
  })
  @ApiResponse({
    status: 200,
    description: 'Invitation accepted successfully.',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid token or user email mismatch.',
  })
  @ApiResponse({
    status: 404,
    description: 'Invitation not found or expired.',
  })
  @ApiResponse({
    status: 409,
    description: 'User already member of organization.',
  })
  async acceptInvitation(
    @Body() dto: AcceptInvitationDto,
    @Req() req: { user: { id: string } },
  ) {
    return this.invitationService.acceptInvitation(dto, req.user.id);
  }

  @Delete(':invitationId')
  @ApiOperation({
    summary: 'Revoke an invitation',
    description: 'Revoke a pending invitation (admin only)',
  })
  @ApiParam({
    name: 'invitationId',
    description: 'Invitation ID',
    example: 'inv-123',
  })
  @ApiResponse({
    status: 200,
    description: 'Invitation revoked successfully.',
  })
  @ApiResponse({
    status: 404,
    description: 'Invitation not found.',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid request or invitation cannot be revoked.',
  })
  @Roles('ORG_ADMIN', 'WORKSPACE_ADMIN')
  async revokeInvitation(
    @Param('invitationId') invitationId: string,
    @Req() req: { user: { id: string } },
  ) {
    const dto = { invitationId };
    return this.invitationService.revokeInvitation(dto, req.user.id);
  }

  @Get('check')
  @ApiOperation({
    summary: 'Check pending invitations for current user',
    description: 'Get pending invitations for the authenticated user email',
  })
  @ApiResponse({
    status: 200,
    description: 'List of pending invitations for user.',
  })
  async checkPendingInvitations(@Req() req: { user: { email: string } }) {
    if (!req.user?.email) {
      throw new BadRequestException('User email is required');
    }
    return this.invitationService.checkPendingInvitations(req.user.email);
  }

  @Post('resend')
  @ApiOperation({
    summary: 'Resend invitation',
    description: 'Admin-resend invitation to same email/org/workspace',
  })
  @ApiResponse({
    status: 200,
    description: 'Invitation resent successfully.',
  })
  @ApiResponse({
    status: 404,
    description: 'Invitation not found.',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid request or invitation cannot be resent.',
  })
  @Roles('ORG_ADMIN', 'WORKSPACE_ADMIN')
  async resendInvitation(
    @Body() dto: ResendInvitationDto,
    @Req() req: { user: { id: string } },
  ) {
    return this.invitationService.resendInvitation(dto, req.user.id);
  }

  @Get()
  @ApiOperation({
    summary: 'List invitations',
    description: 'Admin management view to filter invites for org/workspace',
  })
  @ApiResponse({
    status: 200,
    description: 'List of invitations with pagination.',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid filters or unauthorized access.',
  })
  @Roles('ORG_ADMIN')
  async listInvitations(
    @Query() filters: ListInvitationsDto,
    @Req() req: { user: { id: string } },
  ) {
    return this.invitationService.listInvitationsWithFilters(
      filters,
      req.user.id,
    );
  }
}
