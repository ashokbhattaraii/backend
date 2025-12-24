import { applyDecorators } from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiResponse } from '@nestjs/swagger';

export const ApiCreateApiKey = () =>
  applyDecorators(
    ApiOperation({ summary: 'Create a new API key for an organization' }),
    ApiResponse({ status: 201, description: 'API key successfully created.' }),
    ApiHeader({
      name: 'x-tenant-id',
      description: 'Workspace Slug Only',
      required: true,
      example: 'user-123',
    }),
  );

export const ApiGetApiKeys = () =>
  applyDecorators(
    ApiOperation({ summary: 'Get all API keys for an organization' }),
    ApiResponse({ status: 200, description: 'API keys successfully retrieved.' }),
    ApiHeader({
      name: 'x-tenant-id',
      description: 'Workspace Slug Only',
      required: true,
      example: 'tenant-123',
    }),
  );

export const ApiDeleteApiKey = () =>
  applyDecorators(
    ApiHeader({
      name: 'x-tenant-id',
      description: 'Workspace Slug Only',
      required: true,
      example: 'user-123',
    }),
    ApiOperation({ summary: 'Delete an API key by id' }),
    ApiResponse({ status: 200, description: 'API key successfully deleted.' }),
  );
