import { applyDecorators } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiQuery, ApiResponse } from '@nestjs/swagger';
import {
  ChannelResponseDto,
  ErrorResponseDto,
  SuccessResponseDto,
  WorkspaceResponseDto,
} from './dto';

export const ApiInstallSlackOAuth = () =>
  applyDecorators(
    ApiOperation({
      summary: 'List all workspaces for current user',
      description: 'Returns workspaces user has access to, used for dashboard navigation',
    }),
    ApiResponse({
      status: 200,
      description: 'User workspaces and organizations.',
    }),
  );

export const ApiOAuthCallback = () =>
  applyDecorators(
    ApiOperation({
      summary: 'Handle Slack OAuth callback',
      description: 'Processes the OAuth callback from Slack and redirects to the frontend',
    }),
    ApiQuery({ name: 'code', required: false, type: String }),
    ApiQuery({ name: 'state', required: false, type: String }),
    ApiQuery({ name: 'error', required: false, type: String }),
    ApiResponse({
      status: 302,
      description: 'Redirects to frontend with installation details',
    }),
    ApiResponse({
      status: 400,
      description: 'OAuth authorization failed or missing code',
      type: ErrorResponseDto,
    }),
    ApiResponse({
      status: 500,
      description: 'Failed to complete OAuth flow',
      type: ErrorResponseDto,
    }),
  );

export const ApiGetInstalledWorkspaces = () =>
  applyDecorators(
    ApiOperation({
      summary: 'Get all installed Slack workspaces',
      description: 'Returns a list of all Slack workspaces where the app is installed',
    }),
    ApiResponse({
      status: 200,
      description: 'List of installed workspaces',
      type: [WorkspaceResponseDto],
    }),
    ApiResponse({
      status: 500,
      description: 'Failed to fetch workspaces',
      type: ErrorResponseDto,
    }),
  );

export const ApiGetWorkspaceByInternalIdOrSlug = () =>
  applyDecorators(
    ApiOperation({
      summary: 'Get Slack workspace by internal workspace ID or slug',
      description:
        'Returns the Slack workspace information for the specified internal workspace ID or slug. Automatically detects if the identifier is a UUID or slug.',
    }),
    ApiParam({
      name: 'identifier',
      description: 'Workspace ID (UUID) or slug. The endpoint automatically detects the type.',
      example: '550e8400-e29b-41d4-a716-446655440000',
      type: String,
    }),
    ApiResponse({
      status: 200,
      description: 'Slack workspace found',
      type: WorkspaceResponseDto,
    }),
    ApiResponse({
      status: 404,
      description: 'Workspace or Slack workspace not found',
      type: ErrorResponseDto,
    }),
    ApiResponse({
      status: 500,
      description: 'Failed to fetch workspace',
      type: ErrorResponseDto,
    }),
  );

export const ApiToggleWorkspaceStatus = () =>
  applyDecorators(
    ApiOperation({
      summary: 'Toggle Slack workspace status',
      description:
        'Toggles the active/inactive status of a Slack workspace for the specified workspace UUID.',
    }),
    ApiParam({
      name: 'workspaceId',
      description: 'Workspace ID (UUID)',
      example: '550e8400-e29b-41d4-a716-446655440000',
      type: String,
    }),
    ApiResponse({
      status: 200,
      description: 'Workspace status toggled successfully',
      schema: {
        type: 'object',
        properties: {
          status: {
            type: 'boolean',
            description: 'New status (true = active, false = inactive)',
          },
          message: { type: 'string', description: 'Status change message' },
        },
      },
    }),
    ApiResponse({
      status: 400,
      description: 'Invalid UUID format',
      type: ErrorResponseDto,
    }),
    ApiResponse({
      status: 404,
      description: 'Workspace or Slack workspace not found',
      type: ErrorResponseDto,
    }),
    ApiResponse({
      status: 500,
      description: 'Failed to toggle workspace status',
      type: ErrorResponseDto,
    }),
  );

export const ApiGetChannelsForWorkspace = () =>
  applyDecorators(
    ApiOperation({
      summary: 'Get all channels for a Slack workspace',
      description:
        'Returns a list of all channels in the specified Slack workspace with their connection status',
    }),
    ApiParam({
      name: 'workspaceId',
      description: 'Internal workspace ID (UUID)',
      example: '550e8400-e29b-41d4-a716-446655440000',
      type: String,
    }),
    ApiResponse({
      status: 200,
      description: 'List of channels',
      type: [ChannelResponseDto],
    }),
    ApiResponse({
      status: 404,
      description: 'Workspace or Slack workspace not found',
      type: ErrorResponseDto,
    }),
    ApiResponse({
      status: 500,
      description: 'Failed to fetch channels',
      type: ErrorResponseDto,
    }),
  );

export const ApiInstallChannel = () =>
  applyDecorators(
    ApiOperation({
      summary: 'Install bot to a Slack channel',
      description:
        'Joins the bot to the specified channel in Slack and adds it to the workspace targets array',
    }),
    ApiParam({
      name: 'workspaceId',
      description: 'Internal workspace ID (UUID)',
      example: '550e8400-e29b-41d4-a716-446655440000',
      type: String,
    }),
    ApiParam({
      name: 'channelId',
      description: 'Slack channel ID',
      example: 'C0A335M7MHU',
    }),
    ApiResponse({
      status: 200,
      description: 'Channel installed successfully',
      type: SuccessResponseDto,
    }),
    ApiResponse({
      status: 404,
      description: 'Workspace or Slack workspace not found',
      type: ErrorResponseDto,
    }),
    ApiResponse({
      status: 500,
      description: 'Failed to install channel',
      type: ErrorResponseDto,
    }),
  );

export const ApiUninstallChannel = () =>
  applyDecorators(
    ApiOperation({
      summary: 'Uninstall bot from a Slack channel',
      description:
        'Removes the bot from the specified channel in Slack and removes it from the workspace targets array',
    }),
    ApiParam({
      name: 'workspaceId',
      description: 'Internal workspace ID (UUID)',
      example: '550e8400-e29b-41d4-a716-446655440000',
      type: String,
    }),
    ApiParam({
      name: 'channelId',
      description: 'Slack channel ID',
      example: 'C0A335M7MHU',
    }),
    ApiResponse({
      status: 200,
      description: 'Channel uninstalled successfully',
      type: SuccessResponseDto,
    }),
    ApiResponse({
      status: 404,
      description: 'Workspace or Slack workspace not found',
      type: ErrorResponseDto,
    }),
    ApiResponse({
      status: 500,
      description: 'Failed to uninstall channel',
      type: ErrorResponseDto,
    }),
  );

export const ApiUninstallWorkspace = () =>
  applyDecorators(
    ApiOperation({
      summary: 'Uninstall app from Slack workspace',
      description:
        'Completely removes the app from the specified Slack workspace, revoking all tokens',
    }),
    ApiParam({
      name: 'workspaceId',
      description: 'Internal workspace ID (UUID)',
      example: '550e8400-e29b-41d4-a716-446655440000',
      type: String,
    }),
    ApiResponse({
      status: 200,
      description: 'Workspace uninstalled successfully',
      type: SuccessResponseDto,
    }),
    ApiResponse({
      status: 404,
      description: 'Workspace or Slack workspace not found',
      type: ErrorResponseDto,
    }),
    ApiResponse({
      status: 500,
      description: 'Failed to uninstall workspace',
      type: ErrorResponseDto,
    }),
  );
