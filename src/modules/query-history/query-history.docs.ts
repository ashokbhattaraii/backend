import { applyDecorators } from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiOkResponse, ApiQuery, ApiResponse } from '@nestjs/swagger';

export const ApiGetUserHistory = () =>
  applyDecorators(
    ApiOperation({ summary: 'Get query history for a specific user in the workspace' }),
    ApiHeader({
      name: 'x-tenant-id',
      description: 'Workspace Slug Only',
      required: true,
      example: 'workspace-123',
    }),
    ApiQuery({ name: 'limit', required: false, example: 50 }),
    ApiQuery({ name: 'offset', required: false, example: 0 }),
    ApiOkResponse({ description: 'List of user-specific query history records' }),
    ApiResponse({ status: 400, description: 'Workspace not found' }),
    ApiResponse({ status: 404, description: 'No history found for user' }),
  );
