import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiHeader, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { CreateWebDocumentDto } from './dto';
export const ApiCreateWebDocument = () =>
  applyDecorators(
    ApiOperation({ summary: 'Create a new Web Document' }),
    ApiBody({ type: CreateWebDocumentDto }),
    ApiHeader({
      name: 'x-tenant-id',
      description: 'Workspace Slug Only',
      required: true,
      example: 'workspace-123',
    }),
    ApiResponse({ status: 201, description: 'Web Document created successfully.' }),
    ApiResponse({ status: 400, description: 'Invalid Web Document data.' }),
  );
export const ApiListWebDocuments = () =>
  applyDecorators(
    ApiOperation({ summary: 'List all Web Documents in a Workspace' }),
    ApiHeader({
      name: 'x-tenant-id',
      description: 'Workspace Slug Only',
      required: true,
      example: 'workspace-123',
    }),
    ApiResponse({ status: 200, description: 'List of Web Documents.' }),
    ApiResponse({ status: 404, description: 'No Web Documents found.' }),
  );

export const ApiGetWebDocument = () =>
  applyDecorators(
    ApiOperation({ summary: 'Get Web Document by ID' }),
    ApiParam({ name: 'id', description: 'Web Document ID' }),
    ApiHeader({
      name: 'x-tenant-id',
      description: 'Workspace Slug Only',
      required: true,
      example: 'workspace-123',
    }),
    ApiResponse({ status: 200, description: 'Web Document details.' }),
    ApiResponse({ status: 404, description: 'Web Document not found.' }),
  );

export const ApiUpdateWebDocument = () =>
  applyDecorators(
    ApiOperation({
      summary: 'Update Web Document by ID',
      description: 'Partially update Web Document fields.',
    }),
    ApiParam({ name: 'id', description: 'Web Document ID' }),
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
          url: { type: 'string', description: 'Web Document URL' },
          content: { type: 'string', description: 'Web Document Content' },
        },
      },
    }),
    ApiResponse({ status: 200, description: 'Web Document updated successfully.' }),
    ApiResponse({ status: 404, description: 'Web Document not found.' }),
  );

export const ApiDeleteWebDocument = () =>
  applyDecorators(
    ApiOperation({ summary: 'Delete Web Document by ID' }),
    ApiParam({ name: 'id', description: 'Web Document ID' }),
    ApiHeader({
      name: 'x-tenant-id',
      description: 'Workspace Slug Only',
      required: true,
      example: 'workspace-123',
    }),
    ApiResponse({ status: 200, description: 'Web Document deleted successfully.' }),
    ApiResponse({ status: 404, description: 'Web Document not found.' }),
  );
