import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { CreateMcpServerDto } from './dto';

export const ApiCreateMcpServer = () => {
  return applyDecorators(
    ApiOperation({ summary: 'Create a new MCP Server' }),
    ApiBody({ type: CreateMcpServerDto }),
    ApiResponse({ status: 201, description: 'MCP Server created successfully.' }),
    ApiResponse({ status: 400, description: 'Invalid MCP Server data.' }),
  );
};
export const ApiListMcpServers = () => {
  return applyDecorators(
    ApiOperation({ summary: 'List all MCP Servers' }),
    ApiResponse({ status: 200, description: 'List of MCP Servers.' }),
    ApiResponse({ status: 404, description: 'No MCP Servers found.' }),
  );
};

export const ApiGetMcpServer = () => {
  return applyDecorators(
    ApiOperation({ summary: 'Get MCP Server by ID' }),
    ApiResponse({ status: 200, description: 'MCP Server details.' }),
    ApiResponse({ status: 404, description: 'MCP Server not found.' }),
  );
};
export const ApiGetMcpServerBySector = () => {
  return applyDecorators(
    ApiOperation({ summary: 'Get MCP Server by Sector Name' }),

    ApiResponse({ status: 200, description: 'MCP Server details.' }),
    ApiResponse({ status: 404, description: 'MCP Server not found for the given sector.' }),
  );
};
export const ApiGeToolsByWorkspaceId = () => {
  return applyDecorators(
    ApiOperation({ summary: 'Get MCP Server with Tools by Workspace ID and Sector Name' }),
    ApiParam({ name: 'workspaceId', description: 'Workspace ID' }),
    ApiResponse({ status: 200, description: 'MCP Server and its tools details.' }),
    ApiResponse({
      status: 404,
      description: 'MCP Server not found for the given workspace and sector.',
    }),
  );
};
export const ApiUpdateMcpServer = () => {
  return applyDecorators(
    ApiOperation({
      summary: 'Update MCP Server by ID',
      description: 'Partially update MCP server fields.',
    }),
    ApiParam({ name: 'id', description: 'MCP Server ID' }),
    ApiBody({
      schema: {
        type: 'object',
        properties: {
          name: { type: 'string', description: 'Server name' },
          url: { type: 'string', description: 'Server URL' },
          sectorName: { type: 'string', description: 'Sector name' },
          isActive: { type: 'boolean', description: 'Server active status' },
          authentication: {
            type: 'object',
            description: 'Authentication headers or tokens',
          },
        },
        example: { isActive: true },
      },
    }),
    ApiResponse({ status: 200, description: 'MCP Server updated successfully.' }),
    ApiResponse({ status: 400, description: 'Bad request or validation failed.' }),
    ApiResponse({ status: 404, description: 'MCP Server not found.' }),
  );
};
export const ApiDeleteMcpServer = () => {
  return applyDecorators(
    ApiOperation({ summary: 'Delete MCP Server by ID' }),
    ApiResponse({ status: 200, description: 'MCP Server deleted successfully.' }),
    ApiResponse({ status: 404, description: 'MCP Server not found.' }),
  );
};

export const ApiSyncServerTools = () => {
  return applyDecorators(
    ApiOperation({
      summary: 'Sync tools from MCP server to database',
      description:
        'Fetches all available tools from the MCP server and saves/updates them in the database',
    }),
    ApiParam({ name: 'id', description: 'MCP Server ID' }),
    ApiResponse({
      status: 200,
      description:
        'Tools synced successfully. Returns sync statistics (created, updated, errors) and synced tools.',
    }),
    ApiResponse({ status: 404, description: 'MCP Server not found.' }),
    ApiResponse({
      status: 500,
      description: 'Failed to connect to MCP server or sync tools.',
    }),
  );
};

export const ApiUpdateMcpTool = () => {
  return applyDecorators(
    ApiOperation({
      summary: 'Update MCP Tool',
      description: 'Partially update MCP tool fields.',
    }),
    ApiParam({ name: 'id', description: 'MCP Server ID' }),
    ApiParam({ name: 'toolId', description: 'MCP Tool ID' }),
    ApiBody({
      schema: {
        type: 'object',
        properties: {
          name: { type: 'string', description: 'Tool name' },
          description: { type: 'string', description: 'Tool description' },
          isActive: { type: 'boolean', description: 'Tool active status' },
        },
        example: { name: 'tool-name', description: 'Tool description', isActive: true },
      },
    }),
    ApiResponse({
      status: 200,
      description: 'Tool updated successfully. Returns the updated tool object.',
    }),
    ApiResponse({ status: 400, description: 'Bad request or validation failed.' }),
    ApiResponse({ status: 404, description: 'MCP Server or Tool not found.' }),
  );
};
