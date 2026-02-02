import { applyDecorators } from '@nestjs/common';
import {
  ApiBody,
  ApiConsumes,
  ApiHeader,
  ApiOperation,
  ApiParam,
  ApiResponse,
} from '@nestjs/swagger';

export const ApiGetMyWorkspaces = () =>
  applyDecorators(
    ApiOperation({
      summary: 'List all workspaces for current user',
      description: 'Returns workspaces user has access to, used for dashboard navigation',
    }),
    ApiHeader({
      name: 'x-api-key',
      description: 'API Key for authentication',
      // required: false,
      example: 'your-api-key-here',
    }),
    ApiResponse({
      status: 200,
      description: 'User workspaces and organizations.',
    }),
  );

export const ApiUploadWorkspacePhoto = () =>
  applyDecorators(
    ApiOperation({
      summary: 'Upload workspace photo (max 10MB)',
    }),
    ApiConsumes('multipart/form-data'),
    ApiBody({
      schema: {
        type: 'object',
        properties: {
          file: {
            type: 'string',
            format: 'binary',
          },
        },
      },
    }),
  );

export const ApiRemoveWorkspaceImage = () =>
  applyDecorators(
    ApiOperation({ summary: 'Remove Workspace image' }),
    ApiResponse({
      status: 200,
      description: 'Workspace logo removed successfully.',
    }),
  );

export const ApiGetWorkspaceSettings = () =>
  applyDecorators(
    ApiOperation({
      summary: 'Get workspace settings',
      description: 'Retrieves the settings for the specified workspace.',
    }),
    ApiHeader({
      name: 'x-tenant-id',
      description: 'Workspace Slug Only',
      required: true,
      example: 'workspace-123',
    }),
    ApiHeader({
      name: 'x-api-key',
      description: 'API Key for authentication',
      // required: false,
      example: 'your-api-key-here',
    }),
    // ApiHe
    ApiResponse({
      status: 200,
      description: 'Workspace settings retrieved successfully.',
    }),
  );

export const ApiCreateWorkspace = () =>
  applyDecorators(
    ApiOperation({
      summary: "Create a new workspace under user's organization",
      description:
        'Creates workspace under organization where user is ORG_ADMIN. Creator becomes WORKSPACE_ADMIN.',
    }),
    ApiResponse({ status: 201, description: 'Workspace created successfully.' }),
  );

export const ApiInviteWorkspaceMember = () =>
  applyDecorators(
    ApiHeader({
      name: 'x-tenant-id',
      description: 'Workspace Slug Only',
      required: true,
      example: 'workspace-123',
    }),
    ApiOperation({
      summary: 'Invite user to workspace by email',
      description:
        'WORKSPACE_ADMIN can invite users by email. If user exists in system, they are added directly. If user does not exist, an invitation email is sent with signup link.',
    }),
    ApiResponse({
      status: 201,
      description: 'User added to workspace or invitation sent successfully.',
      schema: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          message: {
            type: 'string',
            example: 'User added to workspace successfully',
          },
          userAdded: { type: 'boolean', example: true },
          workspaceRole: {
            type: 'object',
            description: 'Workspace role details',
          },
          invitation: {
            type: 'object',
            description: 'Invitation details (if invitation was sent)',
          },
        },
      },
    }),
  );

export const ApiGetWorkspaceMembers = () =>
  applyDecorators(
    ApiOperation({
      summary: 'List workspace members',
      description: 'Returns list of users in the workspace with role and joinedAt.',
    }),
    ApiResponse({
      status: 200,
      description: 'Workspace members list',
      schema: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            email: { type: 'string' },
            role: { type: 'string' },
            joinedAt: { type: 'string', format: 'date-time' },
          },
        },
      },
    }),
  );

export const ApiUpdateWorkspace = () =>
  applyDecorators(
    ApiOperation({
      summary: "Update the workspace under user's organization",
      description:
        'Updates workspace under organization where user is ORG_ADMIN or WORKSPACE_ADMIN',
    }),
    ApiResponse({ status: 200, description: 'Workspace updated successfully.' }),
  );

export const ApiDeleteWorkspace = () =>
  applyDecorators(
    ApiOperation({
      summary: 'Delete workspace',
    }),
    ApiResponse({
      status: 200,
      description: 'Workspace deleted successfully.',
    }),
  );

export const ApiUpdateWorkspaceSettings = () =>
  applyDecorators(
    ApiOperation({
      summary: 'Update workspace settings',
      description: 'Updates the settings for the specified workspace.',
    }),
    ApiHeader({
      name: 'x-tenant-id',
      description: 'Workspace Slug Only',
      required: true,
      example: 'user-123',
    }),
    ApiResponse({
      status: 200,
      description: 'Workspace settings updated successfully.',
    }),
    ApiResponse({
      status: 400,
      description: 'Bad request - Invalid data provided.',
    }),
    ApiResponse({
      status: 404,
      description: 'Workspace settings not found.',
    }),
  );

export const ApiRemoveUserFromWorkspace = () =>
  applyDecorators(
    ApiOperation({
      summary: 'Remove user from workspace',
      description:
        'WORKSPACE_ADMIN can remove users from workspace. Cannot remove self or other workspace admins.',
    }),
    ApiResponse({
      status: 200,
      description: 'User removed from workspace successfully.',
      schema: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          message: {
            type: 'string',
            example: 'User removed from workspace successfully',
          },
        },
      },
    }),
    ApiResponse({
      status: 400,
      description: 'Bad request - invalid permissions or user not found.',
    }),
  );

export const ApiSetSystemPrompt = () =>
  applyDecorators(
    ApiOperation({ summary: 'Set system prompt for workspace' }),
    ApiResponse({ status: 200, description: 'System Prompt set.' }),
    ApiHeader({
      name: 'x-tenant-id',
      description: 'Workspace/Organization Slug',
      required: true,
      example: 'user-123',
    }),
  );

export const ApiWorkspaceToolsToggle = () =>
  applyDecorators(
    ApiOperation({ summary: 'Enable or disable MCP tools for the workspace' }),
    ApiParam({ name: 'workspaceId', description: 'Workspace ID' }),
    ApiParam({ name: 'toolId', description: 'MCP Tool ID' }),
    ApiBody({
      schema: {
        type: 'object',
        properties: {
          enabled: { type: 'boolean', description: 'Enable or disable the tool' },
        },
        example: { enabled: true },
      },
    }),
    ApiHeader({
      name: 'x-tenant-id',
      description: 'Workspace Slug Only',
      required: true,
      example: 'workspace-123',
    }),
    ApiResponse({ status: 200, description: 'Workspace MCP tool settings updated.' }),
  );

export const ApiUpdateBotName = () =>
  applyDecorators(
    ApiOperation({ summary: 'Update the bot name for the workspace' }),
    ApiBody({
      schema: {
        type: 'object',
        properties: {
          botName: { type: 'string', description: 'New bot name for the workspace' },
        },
        example: { botName: 'HelperBot' },
      },
    }),
    ApiHeader({
      name: 'x-tenant-id',
      description: 'Workspace Slug Only',
      required: true,
      example: 'workspace-123',
    }),
    ApiHeader({
      name: 'x-api-key',
      description: 'API Key for authentication',
      required: true,
      example: 'your-api-key-here',
    }),
    ApiResponse({ status: 200, description: 'Workspace bot name updated successfully.' }),
  );
