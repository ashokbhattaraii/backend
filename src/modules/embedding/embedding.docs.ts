import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiHeader, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { EmbedPdfDto, UnembedWebDocsDto } from './dto';

export const ApiEmbedWebDocs = () =>
  applyDecorators(
    ApiOperation({ summary: 'Embed Web Documents for a Workspace' }),
    ApiResponse({ status: 200, description: 'Web Documents embedded successfully.' }),
    ApiResponse({ status: 400, description: 'Bad request - Invalid document or empty url' }),
    ApiResponse({ status: 404, description: 'Document or Web Document not found' }),
    ApiResponse({ status: 500, description: 'Internal server error during embedding process' }),
    ApiResponse({
      status: 503,
      description: 'Embedding service unavailable - Check Ollama service',
    }),
    ApiHeader({
      name: 'x-tenant-id',
      description: 'Workspace Slug Only',
      required: true,
      example: 'workspace-123',
    }),
    ApiBody({
      type: EmbedPdfDto,
    }),
  );

export const ApiUnembedWebDocs = () =>
  applyDecorators(
    ApiOperation({ summary: 'Unembed Web Documents for a Workspace' }),
    ApiResponse({ status: 200, description: 'Web Documents unembedded successfully.' }),
    ApiResponse({ status: 400, description: 'Bad request - Invalid document or empty url' }),
    ApiResponse({ status: 404, description: 'Document or Web Document not found' }),
    ApiResponse({ status: 500, description: 'Internal server error during unembedding process' }),
    ApiResponse({
      status: 503,
      description: 'Embedding service unavailable - Check Ollama service',
    }),
    ApiHeader({
      name: 'x-tenant-id',
      description: 'Workspace Slug Only',
      required: true,
      example: 'workspace-123',
    }),
    ApiBody({
      type: UnembedWebDocsDto,
    }),
  );
