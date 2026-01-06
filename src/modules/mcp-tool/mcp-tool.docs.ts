import { applyDecorators } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiParam, ApiQuery } from '@nestjs/swagger';

export const ApiListMcpTools = () => {
  return applyDecorators(
    ApiOperation({
      summary: 'List all MCP Tools',
      description: 'Fetches all available tools from all active MCP servers',
    }),
    ApiResponse({
      status: 200,
      description: 'List of MCP Tools from all active servers.',
    }),
    ApiResponse({ status: 404, description: 'No MCP Tools found.' }),
    ApiQuery({
      name: 'enabledTools',
      required: false,
      type: [String],
      description: 'Comma-separated list of tool names to enable (only these will be returned)',
      example: 'get_forex_rates,get_bullion_prices',
    }),
    ApiQuery({
      name: 'disabledTools',
      required: false,
      type: [String],
      description: 'Comma-separated list of tool names to disable (these will be excluded)',
      example: 'get_bullion_prices',
    }),
  );
};

export const ApiGetToolsByServer = () => {
  return applyDecorators(
    ApiOperation({
      summary: 'Get tools from a specific MCP server',
      description: 'Fetches all available tools from a specific MCP server by server ID',
    }),
    ApiParam({
      name: 'serverId',
      description: 'MCP Server UUID',
      type: String,
    }),
    ApiResponse({
      status: 200,
      description: 'List of MCP Tools from the specified server.',
    }),
    ApiResponse({ status: 404, description: 'MCP Server not found or inactive.' }),
    ApiQuery({
      name: 'enabledTools',
      required: false,
      type: [String],
      description: 'Comma-separated list of tool names to enable (only these will be returned)',
    }),
    ApiQuery({
      name: 'disabledTools',
      required: false,
      type: [String],
      description: 'Comma-separated list of tool names to disable (these will be excluded)',
    }),
  );
};

export const ApiGetToolsBySector = () => {
  return applyDecorators(
    ApiOperation({
      summary: 'Get tools from MCP server by sector name',
      description:
        'Fetches all available tools from the MCP server associated with a specific sector',
    }),
    ApiParam({
      name: 'sectorName',
      description: 'Sector name (e.g., "Banking", "Veterinary")',
      type: String,
    }),
    ApiResponse({
      status: 200,
      description: "List of MCP Tools from the sector's MCP server.",
    }),
    ApiResponse({ status: 404, description: 'MCP Server not found for the specified sector.' }),
    ApiQuery({
      name: 'enabledTools',
      required: false,
      type: [String],
      description: 'Comma-separated list of tool names to enable (only these will be returned)',
    }),
    ApiQuery({
      name: 'disabledTools',
      required: false,
      type: [String],
      description: 'Comma-separated list of tool names to disable (these will be excluded)',
    }),
  );
};
