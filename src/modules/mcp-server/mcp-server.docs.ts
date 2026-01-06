import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiParam, ApiQuery, ApiResponse } from '@nestjs/swagger';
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
export const ApiUpdateMcpServer = () => {
  return applyDecorators(
    ApiOperation({ summary: 'Update MCP Server by ID' }),
    ApiParam({ name: 'id', description: 'MCP Server ID' }),
    ApiBody({ type: CreateMcpServerDto }),
    ApiResponse({ status: 200, description: 'MCP Server updated successfully.' }),
    ApiResponse({ status: 404, description: 'MCP Server not found.' }),
  );
};
export const ApiToggleMcpServer = () => {
  return applyDecorators(
    ApiOperation({ summary: 'Toggle MCP Server active/inactive status' }),
    ApiParam({ name: 'id', description: 'MCP Server ID' }),
    ApiResponse({ status: 200, description: 'MCP Server status toggled successfully.' }),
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
      description: 'Tools synced successfully. Returns count of synced and failed tools.',
    }),
    ApiResponse({ status: 404, description: 'MCP Server not found.' }),
    ApiResponse({
      status: 500,
      description: 'Failed to connect to MCP server or sync tools.',
    }),
  );
};

export const ApiToggleMcpTool = () => {
  return applyDecorators(
    ApiOperation({
      summary: 'Toggle MCP Tool active/inactive status',
      description: 'Enables or disables a specific tool for an MCP server',
    }),
    ApiParam({ name: 'serverId', description: 'MCP Server ID' }),
    ApiParam({ name: 'toolId', description: 'MCP Tool ID' }),
    ApiResponse({
      status: 200,
      description: 'Tool status toggled successfully. Returns the updated tool object.',
    }),
    ApiResponse({ status: 404, description: 'MCP Server or Tool not found.' }),
  );
};
