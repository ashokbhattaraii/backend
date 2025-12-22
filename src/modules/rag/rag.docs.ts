import { applyDecorators } from '@nestjs/common';
import { ApiOperation, ApiHeader, ApiBody, ApiResponse, ApiQuery, ApiParam } from '@nestjs/swagger';
import {
  SemanticSearchDto,
  RAGQueryDto,
  RAGResponseDto,
  SemanticSearchResponseDto,
  CollectionInfoDto,
  HealthCheckDto,
} from './dto';

export const ApiSemanticSearch = () =>
  applyDecorators(
    ApiOperation({
      summary: 'Semantic search across document collections',
      description:
        'Performs vector similarity search to find the most relevant document chunks for a given query.',
    }),
    ApiHeader({
      name: 'x-tenant-id',
      description: 'Workspace Slug Only',
      required: true,
      example: 'workspace-123',
    }),
    ApiBody({ type: SemanticSearchDto }),
    ApiResponse({
      status: 200,
      description: 'Search results with relevant document chunks',
      type: SemanticSearchResponseDto,
    }),
    ApiResponse({
      status: 400,
      description: 'Invalid request parameters',
    }),
    ApiResponse({
      status: 404,
      description: 'Organization not found or collection does not exist',
    }),
  );

export const ApiQueryWithRAG = () =>
  applyDecorators(
    ApiOperation({
      summary: 'Ask questions using RAG pipeline',
      description:
        'Combines semantic search with AI generation to provide comprehensive answers based on document knowledge base.',
    }),
    ApiHeader({
      name: 'x-tenant-id',
      description: 'Workspace Slug Only',
      required: true,
      example: 'workspace-123',
    }),
    ApiBody({ type: RAGQueryDto }),
    ApiResponse({
      status: 200,
      description: 'AI-generated answer with source documents',
      type: RAGResponseDto,
    }),
    ApiResponse({
      status: 400,
      description: 'Invalid request parameters',
    }),
    ApiResponse({
      status: 404,
      description: 'Organization not found or no relevant documents',
    }),
    ApiResponse({
      status: 503,
      description: 'AI service unavailable',
    }),
  );

export const ApiSectorRAG = () =>
  applyDecorators(
    ApiOperation({
      summary: 'Ask questions using RAG pipeline',
      description:
        'Combines semantic search with AI generation to provide comprehensive answers based on document knowledge base.',
    }),
    ApiBody({ type: RAGQueryDto }),
    ApiResponse({
      status: 200,
      description: 'AI-generated answer with source documents',
      type: RAGResponseDto,
    }),
    ApiResponse({
      status: 400,
      description: 'Invalid request parameters',
    }),
    ApiResponse({
      status: 503,
      description: 'AI service unavailable',
    }),
  );

export const ApiQueryWithRAGApiKey = () =>
  applyDecorators(
    ApiOperation({
      summary: 'Ask questions api for widgets',
      description:
        'Combines semantic search with AI generation to provide comprehensive answers based on document knowledge base. Uses tenant ID for workspace access.',
    }),
    ApiHeader({
      name: 'x-tenant-id',
      description: 'Workspace Slug Only',
      required: true,
      example: 'user-123',
    }),
    ApiHeader({
      name: 'x-api-key',
      description: 'API Key for authentication (format: rk_...)',
      required: true,
      example: 'rk_1234567890abcdef...',
    }),
    ApiBody({ type: RAGQueryDto }),
    ApiResponse({
      status: 200,
      description: 'AI-generated answer with source documents',
      type: RAGResponseDto,
    }),
    ApiResponse({
      status: 400,
      description: 'Invalid request parameters or missing headers',
    }),
    ApiResponse({
      status: 401,
      description: 'Invalid or missing API key',
    }),
    ApiResponse({
      status: 403,
      description: 'API key validation failed',
    }),
    ApiResponse({
      status: 404,
      description: 'Organization not found or no relevant documents',
    }),
    ApiResponse({
      status: 503,
      description: 'AI service unavailable',
    }),
  );

export const ApiGetCollections = () =>
  applyDecorators(
    ApiOperation({
      summary: 'List available document collections',
      description: 'Returns all available collections (workspaces) in the vector database.',
    }),
    ApiHeader({
      name: 'x-tenant-id',
      description: 'Workspace Slug Only',
      required: true,
      example: 'workspace-123',
    }),
    ApiResponse({
      status: 200,
      description: 'List of available collections',
      schema: {
        type: 'object',
        properties: {
          collections: {
            type: 'array',
            items: { type: 'string' },
            example: ['org-123', 'org-456', 'org-789'],
          },
        },
      },
    }),
  );

export const ApiGetCollectionInfo = () =>
  applyDecorators(
    ApiOperation({
      summary: 'Get collection information',
      description:
        'Returns detailed information about a specific collection including vector count.',
    }),
    ApiHeader({
      name: 'x-tenant-id',
      description: 'Workspace Slug Only',
      required: true,
      example: 'workspace-123',
    }),
    ApiParam({
      name: 'workspaceId',
      description: 'Workspace ID (collection name)',
      example: 'workspace-123',
    }),
    ApiResponse({
      status: 200,
      description: 'Collection information',
      type: CollectionInfoDto,
    }),
    ApiResponse({
      status: 404,
      description: 'Collection not found',
    }),
  );

export const ApiDeleteDocumentVectors = () =>
  applyDecorators(
    ApiOperation({
      summary: 'Delete vectors for a specific document',
      description: 'Removes all vector embeddings associated with a particular document.',
    }),
    ApiHeader({
      name: 'x-tenant-id',
      description: 'Workspace Slug Only',
      required: true,
      example: 'workspace-123',
    }),
    ApiParam({
      name: 'documentId',
      description: 'Document ID to delete vectors for',
      example: 'doc_123',
    }),
    ApiResponse({
      status: 200,
      description: 'Vectors deleted successfully',
      schema: {
        type: 'object',
        properties: {
          message: { type: 'string', example: 'Vectors deleted successfully' },
          deletedCount: { type: 'number', example: 1 },
        },
      },
    }),
    ApiResponse({
      status: 400,
      description: 'Invalid request parameters',
    }),
    ApiResponse({
      status: 404,
      description: 'Document or workspace not found',
    }),
  );

export const ApiHealthCheck = () =>
  applyDecorators(
    ApiOperation({
      summary: 'Health check for RAG services',
      description: 'Checks the status of Qdrant, Ollama, and required AI models.',
    }),
    ApiResponse({
      status: 200,
      description: 'Health status of all services',
      type: HealthCheckDto,
    }),
  );

export const ApiGetCollectionStats = () =>
  applyDecorators(
    ApiOperation({
      summary: 'Get collection statistics',
      description: 'Returns detailed statistics about documents and vectors in a collection.',
    }),
    ApiHeader({
      name: 'x-tenant-id',
      description: 'Workspace Slug Only',
      required: true,
      example: 'workspace-123',
    }),
    ApiParam({
      name: 'workspaceId',
      description: 'Workspace ID (collection name)',
      example: 'workspace-123',
    }),
    ApiQuery({
      name: 'includeDocuments',
      description: 'Include document breakdown in statistics',
      required: false,
      type: Boolean,
      example: false,
    }),
    ApiResponse({
      status: 200,
      description: 'Collection statistics',
      schema: {
        type: 'object',
        properties: {
          totalVectors: { type: 'number', example: 1542 },
          uniqueDocuments: { type: 'number', example: 12 },
          avgVectorsPerDocument: { type: 'number', example: 128.5 },
          collectionSize: { type: 'string', example: '45.2 MB' },
          lastUpdated: { type: 'string', example: '2024-01-15T10:30:00Z' },
        },
      },
    }),
  );
