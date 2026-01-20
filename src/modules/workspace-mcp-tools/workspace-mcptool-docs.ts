import { applyDecorators } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';

export const ApiGetToolsByWorkspaceId = () => {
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
