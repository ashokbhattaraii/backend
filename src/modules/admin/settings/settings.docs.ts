import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiOkResponse, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { VALID_SETTING_NAMES } from './settings.interface';

export const ApiGetSettingByName = () =>
  applyDecorators(
    ApiOperation({ summary: 'Get a setting by name' }),
    ApiParam({
      name: 'name',
      description: 'Name of the setting to retrieve',
      example: 'systemPrompt',
      enum: VALID_SETTING_NAMES,
    }),
    ApiOkResponse({
      description: 'Setting value retrieved successfully.',
      schema: {
        type: 'object',
        properties: {
          name: {
            type: 'string',
            example: 'systemPrompt',
          },
          value: {
            type: 'string',
            example:
              'You are a helpful AI assistant that answers questions based on the provided context.',
          },
        },
      },
    }),
  );

export const ApiCreateSettings = () =>
  applyDecorators(
    ApiOperation({ summary: 'Create admin settings (initial setup)' }),
    ApiResponse({ status: 201, description: 'Settings created successfully.' }),
    ApiBody({
      schema: {
        type: 'object',
        properties: {
          systemPrompt: {
            type: 'string',
            example:
              'You are a helpful AI assistant that answers questions based on the provided context.',
            description: 'System prompt for the AI assistant',
            maxLength: 10000,
          },
          workspacePrompt: {
            type: 'string',
            example:
              'You are a helpful AI assistant that answers questions based on the provided context.',
            description: 'Workspace prompt for the AI assistant',
            maxLength: 10000,
          },
        },
        description:
          'Settings object. Fails if settings already exist. Use PATCH to update existing settings.',
      },
    }),
  );

export const ApiUpdateSettings = () =>
  applyDecorators(
    ApiOperation({ summary: 'Update admin settings (partial update)' }),
    ApiResponse({ status: 200, description: 'Settings updated successfully.' }),
    ApiBody({
      schema: {
        type: 'object',
        properties: {
          systemPrompt: {
            type: 'string',
            example:
              'You are a helpful AI assistant that answers questions based on the provided context.',
            description: 'System prompt for the AI assistant',
            maxLength: 10000,
          },
          workspacePrompt: {
            type: 'string',
            example:
              'You are a helpful AI assistant that answers questions based on the provided context.',
            description: 'Workspace prompt for the AI assistant',
            maxLength: 10000,
          },
        },
        description:
          'Partial settings object. Only include fields you want to update. Creates settings if none exist (upsert).',
      },
    }),
  );

export const ApiGetSettings = () =>
  applyDecorators(
    ApiOperation({ summary: 'Get all settings' }),
    ApiOkResponse({
      description: 'All settings retrieved successfully.',
      schema: {
        type: 'object',
        properties: {
          id: {
            type: 'string',
            example: '123e4567-e89b-12d3-a456-426614174000',
          },
          systemPrompt: {
            type: 'string',
            example:
              'You are a helpful AI assistant that answers questions based on the provided context.',
          },
          workspacePrompt: {
            type: 'string',
            example:
              'You are a helpful AI assistant that answers questions based on the provided context.',
          },
          createdAt: {
            type: 'string',
            format: 'date-time',
          },
          updatedAt: {
            type: 'string',
            format: 'date-time',
          },
        },
      },
    }),
  );
