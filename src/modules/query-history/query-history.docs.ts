import { applyDecorators } from '@nestjs/common';
import {
  ApiHeader,
  ApiOperation,
  ApiOkResponse,
  ApiQuery,
  ApiResponse,
  ApiParam,
} from '@nestjs/swagger';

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

export const ApiGetWorkspaceQueryHistory = () =>
  applyDecorators(
    ApiOperation({ summary: 'Get query history for a workspace' }),
    ApiHeader({
      name: 'x-tenant-id',
      description: 'Workspace Slug Only',
      required: true,
      example: 'workspace-123',
    }),
    ApiQuery({ name: 'limit', required: false, example: 50 }),
    ApiQuery({ name: 'offset', required: false, example: 0 }),
    ApiOkResponse({ description: 'List of workspace query history records' }),
    ApiResponse({ status: 400, description: 'Workspace not found' }),
  );

export const ApiGetOrganizationUsageReport = () =>
  applyDecorators(
    ApiOperation({
      summary: 'Get aggregated AI usage statistics for an organization',
    }),

    ApiParam({
      name: 'orgId',
      description: 'Organization ID',
      example: 'org_123',
    }),

    ApiQuery({
      name: 'startDate',
      required: false,
      description: 'Start date for filtering usage (YYYY-MM-DD)',
      example: '2026-03-01',
    }),

    ApiQuery({
      name: 'endDate',
      required: false,
      description: 'End date for filtering usage (YYYY-MM-DD)',
      example: '2026-03-12',
    }),

    // optional user filter + pagination for combined response
    ApiQuery({
      name: 'userId',
      required: false,
      description: 'Optional user ID to filter results',
    }),
    ApiQuery({
      name: 'limit',
      required: false,
      description: 'Number of query records to return (when combined)',
      example: 50,
    }),
    ApiQuery({
      name: 'offset',
      required: false,
      description: 'Pagination offset (when combined)',
      example: 0,
    }),

    ApiOkResponse({
      description: 'Organization usage summary retrieved successfully',
      schema: {
        example: {
          data: {
            totalQueries: 3,
            avgConfidence: 29.33,
            avgProcessingTime: 1237,
            avgTokensUsed: 570.66,
            totalCost: 0.0045,
          },
        },
      },
    }),

    ApiResponse({
      status: 400,
      description: 'Invalid request parameters',
    }),

    ApiResponse({
      status: 404,
      description: 'Organization not found',
    }),
  );
