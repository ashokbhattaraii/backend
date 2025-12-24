import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiResponse, ApiParam } from '@nestjs/swagger';
import { CreateInvitationDto, AcceptInvitationDto, ResendInvitationDto } from './dto';

export const ApiCreateInvitation = () =>
  applyDecorators(
    ApiOperation({
      summary: 'Create a new invitation',
      description: 'Invite a user to join an organization with a specific role',
    }),
    ApiBody({ type: CreateInvitationDto }),
    ApiResponse({
      status: 201,
      description: 'Invitation created successfully.',
    }),
    ApiResponse({
      status: 400,
      description: 'Bad request - validation errors or permission denied.',
    }),
    ApiResponse({
      status: 409,
      description: 'User already exists or pending invitation found.',
    }),
  );

export const ApiListInvitationsForOrganization = () =>
  applyDecorators(
    ApiOperation({
      summary: 'List pending invitations for an organization',
      description: 'Get all pending invitations for a specific organization (legacy endpoint)',
    }),
    ApiParam({
      name: 'organizationId',
      description: 'Organization ID',
      example: 'org-123',
    }),
    ApiResponse({
      status: 200,
      description: 'List of pending invitations.',
    }),
  );

export const ApiAcceptInvitation = () =>
  applyDecorators(
    ApiOperation({
      summary: 'Accept an invitation',
      description: 'Accept a pending invitation using the invitation token',
    }),
    ApiBody({ type: AcceptInvitationDto }),
    ApiResponse({
      status: 200,
      description: 'Invitation accepted successfully.',
    }),
    ApiResponse({
      status: 400,
      description: 'Invalid token or user email mismatch.',
    }),
    ApiResponse({
      status: 404,
      description: 'Invitation not found or expired.',
    }),
    ApiResponse({
      status: 409,
      description: 'User already member of organization.',
    }),
  );

export const ApiRevokeInvitation = () =>
  applyDecorators(
    ApiOperation({
      summary: 'Revoke an invitation',
      description: 'Revoke a pending invitation (admin only)',
    }),
    ApiParam({
      name: 'invitationId',
      description: 'Invitation ID',
      example: 'inv-123',
    }),
    ApiResponse({
      status: 200,
      description: 'Invitation revoked successfully.',
    }),
    ApiResponse({
      status: 404,
      description: 'Invitation not found.',
    }),
    ApiResponse({
      status: 400,
      description: 'Invalid request or invitation cannot be revoked.',
    }),
  );

export const ApiCheckPendingInvitations = () =>
  applyDecorators(
    ApiOperation({
      summary: 'Check pending invitations for current user',
      description: 'Get pending invitations for the authenticated user email',
    }),
    ApiResponse({
      status: 200,
      description: 'List of pending invitations for user.',
    }),
  );

export const ApiResendInvitation = () =>
  applyDecorators(
    ApiOperation({
      summary: 'Resend invitation',
      description: 'Admin-resend invitation to same email/org/workspace',
    }),
    ApiBody({ type: ResendInvitationDto }),
    ApiResponse({
      status: 200,
      description: 'Invitation resent successfully.',
    }),
    ApiResponse({
      status: 404,
      description: 'Invitation not found.',
    }),
    ApiResponse({
      status: 400,
      description: 'Invalid request or invitation cannot be resent.',
    }),
  );

export const ApiListInvitations = () =>
  applyDecorators(
    ApiOperation({
      summary: 'List invitations',
      description: 'Admin management view to filter invites for org/workspace',
    }),
    ApiResponse({
      status: 200,
      description: 'List of invitations with pagination.',
    }),
    ApiResponse({
      status: 400,
      description: 'Invalid filters or unauthorized access.',
    }),
  );
