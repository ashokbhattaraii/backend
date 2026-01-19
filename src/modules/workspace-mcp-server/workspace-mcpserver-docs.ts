import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiHeader, ApiOperation, ApiResponse } from '@nestjs/swagger';

export const ApiCreateWorkspaceMcpserver = () =>
  applyDecorators(
    ApiOperation({ summary: 'Create a Workspace MCP server configuration' }),
    ApiHeader({
      name: 'x-tenant-id',
      description: 'Workspace Slug Only',
      required: true,
      example: 'workspace-123',
    }),
    ApiBody({
      schema: {
        type: 'object',
        properties: {
          mcpServerId: { type: 'string', description: 'MCP Server ID' },
          authentication: {
            type: 'object',
            description: 'Authentication details as key-value pairs',
            additionalProperties: { type: 'string' },
          },
        },
        required: ['mcpServerId', 'authentication'],
      },
    }),
    ApiResponse({ status: 201, description: 'Workspace MCP server created successfully.' }),
    ApiResponse({ status: 404, description: 'Workspace not found.' }),
  );

export const ApiToggleWorkspaceMcpserver = () =>
  applyDecorators(
    ApiOperation({ summary: 'Enable or disable a Workspace MCP server configuration' }),
    ApiHeader({
      name: 'x-tenant-id',
      description: 'Workspace Slug Only',
      required: true,
      example: 'workspace-123',
    }),
    ApiBody({
      schema: {
        type: 'object',
        properties: {
          isActive: { type: 'boolean', description: 'Set to true to enable, false to disable' },
        },
        required: ['isActive'],
      },
    }),
    ApiResponse({ status: 200, description: 'Workspace MCP server status updated successfully.' }),
    ApiResponse({ status: 400, description: 'Invalid request or status already set.' }),
    ApiResponse({ status: 404, description: 'Workspace not found.' }),
  );

export const ApiUpdateWorkspaceMcpserver = () =>
  applyDecorators(
    ApiOperation({
      summary: 'Update authentication details for a Workspace MCP server configuration',
    }),
    ApiHeader({
      name: 'x-tenant-id',
      description: 'Workspace Slug Only',
      required: true,
      example: 'workspace-123',
    }),
    ApiBody({
      schema: {
        type: 'object',
        properties: {
          authentication: {
            type: 'object',
            description: 'Updated authentication details as key-value pairs',
            additionalProperties: { type: 'string' },
          },
        },
        required: ['authentication'],
      },
    }),
    ApiResponse({ status: 200, description: 'Workspace MCP server updated successfully.' }),
    ApiResponse({ status: 404, description: 'Workspace not found.' }),
  );

export const ApiGetWorkspaceMcpserver = () =>
  applyDecorators(
    ApiOperation({ summary: 'Get Workspace MCP server configuration by ID' }),
    ApiHeader({
      name: 'x-tenant-id',
      description: 'Workspace Slug Only',
      required: true,
      example: 'workspace-123',
    }),
    ApiResponse({ status: 200, description: 'Workspace MCP server details.' }),
    ApiResponse({ status: 404, description: 'Workspace MCP server not found.' }),
  );
export const ApiListWorkspaceMcpserver = () =>
  applyDecorators(
    ApiOperation({ summary: 'List all Workspace MCP server configurations in a Workspace' }),
    ApiHeader({
      name: 'x-tenant-id',
      description: 'Workspace Slug Only',
      required: true,
      example: 'workspace-123',
    }),
    ApiResponse({ status: 200, description: 'List of Workspace MCP servers.' }),
    ApiResponse({ status: 404, description: 'No Workspace MCP servers found.' }),
  );

export const ApiDeleteWorkspaceMcpserver = () =>
  applyDecorators(
    ApiOperation({ summary: 'Delete Workspace MCP server configuration by ID' }),
    ApiHeader({
      name: 'x-tenant-id',
      description: 'Workspace Slug Only',
      required: true,
      example: 'workspace-123',
    }),
    ApiResponse({ status: 200, description: 'Workspace MCP server deleted successfully.' }),
    ApiResponse({ status: 404, description: 'Workspace MCP server not found.' }),
  );
