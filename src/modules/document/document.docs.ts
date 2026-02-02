import { applyDecorators } from '@nestjs/common';
import {
  ApiBody,
  ApiConsumes,
  ApiCreatedResponse,
  ApiHeader,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiResponse,
} from '@nestjs/swagger';
import { UploadResponseDto } from './document.interface';

export const ApiUploadDoc = () =>
  applyDecorators(
    ApiOperation({ summary: 'Upload a PDF document (max 10MB)' }),
    ApiConsumes('multipart/form-data'),
    ApiBody({
      schema: {
        type: 'object',
        properties: {
          file: {
            type: 'string',
            format: 'binary',
          },
        },
      },
    }),
    ApiHeader({
      name: 'x-tenant-id',
      description: 'Workspace Slug Only',
      required: true,
      example: 'workspace-123',
    }),
    ApiCreatedResponse({
      description: 'File uploaded successfully.',
      type: UploadResponseDto,
    }),
    ApiResponse({ status: 400, description: 'Invalid file type or size.' }),
    ApiResponse({
      status: 403,
      description: 'Demo workspace document limit exceeded (max 2 documents).',
    }),
  );

export const ApiUploadDriveDoc = () =>
  applyDecorators(
    ApiOperation({ summary: 'Register a Google Drive document' }),
    ApiBody({
      schema: {
        type: 'object',
        properties: {
          fileName: { type: 'string', example: 'internship-letter.docx.pdf' },
          driveFileId: { type: 'string', example: '1A2B3C4D5E6F7G8H9I0J' },
          url: {
            type: 'string',
            example: 'https://drive.google.com/file/d/1A2B3C4D5E6F7G8H9I0J/view?usp=sharing',
          },
        },
        required: ['fileName', 'driveFileId', 'url'],
      },
    }),
    ApiHeader({
      name: 'x-tenant-id',
      description: 'Workspace Slug Only',
      required: true,
      example: 'workspace-123',
    }),
    ApiCreatedResponse({
      description: 'Google Drive document registered.',
      type: UploadResponseDto,
    }),
    ApiResponse({
      status: 403,
      description: 'Demo workspace document limit exceeded (max 2 documents).',
    }),
  );

export const ApiAllFiles = () =>
  applyDecorators(
    ApiOperation({ summary: 'Get all files for the current workspace' }),
    ApiHeader({
      name: 'x-tenant-id',
      description: 'Workspace Slug Only',
      required: true,
      example: 'workspace-123',
    }),
    ApiHeader({
      name: 'x-api-key',
      description: 'API Key for authentication',
      // required: false,
      example: 'your-api-key-here',
    }),
    ApiOkResponse({
      description: 'List of files for the workspace.',
      schema: {
        type: 'array',
        items: { $ref: '#/components/schemas/DocumentDto' },
      },
    }),
  );

export const ApiDeleteDoc = () =>
  applyDecorators(
    ApiOperation({ summary: 'Delete a document by ID' }),
    ApiHeader({
      name: 'x-tenant-id',
      description: 'Workspace Slug Only',
      required: true,
      example: 'workspace-123',
    }),
    ApiOkResponse({
      description: 'Document deleted.',
      schema: {
        type: 'object',
        properties: {
          message: { type: 'string', example: 'Document deleted.' },
        },
      },
    }),
    ApiResponse({ status: 404, description: 'Document not found.' }),
  );

export const ApiIndustryDocs = () =>
  applyDecorators(
    ApiOperation({
      summary: 'Get documents filtered by industry ( workspaceId = null)',
    }),
    ApiOkResponse({
      description: 'List of documents filtered by industry',
    }),
    ApiHeader({
      name: 'x-tenant-id',
      description: 'Workspace Slug Only',
      required: true,
      example: 'workspace-123',
    }),
    ApiQuery({
      name: 'industry',
      required: false,
      description: 'Comma-separated industries to filter documents',
      type: String,
    }),
  );

export const ApiDocToggle = () =>
  applyDecorators(
    ApiOperation({
      summary: 'Toggle document enabled/disabled status for a workspace (negative check)',
    }),
    ApiHeader({
      name: 'x-tenant-id',
      description: 'Workspace Slug Only',
      required: true,
      example: 'workspace-123',
    }),
    ApiOkResponse({
      description: 'Document status toggled successfully.',
      schema: {
        type: 'object',
        properties: {
          documentId: { type: 'string' },
          enabled: { type: 'boolean' },
          message: { type: 'string' },
        },
      },
    }),
  );
