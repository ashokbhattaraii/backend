import {
  Controller,
  Post,
  Get,
  Delete,
  Body,
  Param,
  Query,
  Req,
  Headers,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiHeader,
  ApiBody,
  ApiResponse,
  ApiQuery,
  ApiParam,
  ApiExtraModels,
} from '@nestjs/swagger';
import { RAGService } from './rag.service';
import { QueryHistoryService } from '../query-history/query-history.service';
import { OrganizationApiKeyService } from '../organization-api-key/organization-api-key.service';
import { PrismaService } from '../../prisma/prisma.service';
import {
  SemanticSearchDto,
  RAGQueryDto,
  DeleteDocumentVectorsDto,
  RAGResponseDto,
  SemanticSearchResponseDto,
  CollectionInfoDto,
  HealthCheckDto,
} from './dto';

@ApiTags('RAG (Retrieval-Augmented Generation)')
@ApiExtraModels(
  SemanticSearchDto,
  RAGQueryDto,
  DeleteDocumentVectorsDto,
  RAGResponseDto,
  SemanticSearchResponseDto,
  CollectionInfoDto,
  HealthCheckDto,
)
@Controller('rag')
export class RAGController {
  constructor(
    private readonly ragService: RAGService,
    private readonly queryHistoryService: QueryHistoryService,
    private readonly apiKeyService: OrganizationApiKeyService,
    private readonly prisma: PrismaService,
  ) {}

  @Post('search')
  @ApiOperation({
    summary: 'Semantic search across document collections',
    description:
      'Performs vector similarity search to find the most relevant document chunks for a given query.',
  })
  @ApiHeader({
    name: 'x-tenant-id',
    description: 'Workspace/Organization Slug',
    required: true,
    example: 'org-123',
  })
  @ApiBody({ type: SemanticSearchDto })
  @ApiResponse({
    status: 200,
    description: 'Search results with relevant document chunks',
    type: SemanticSearchResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid request parameters',
  })
  @ApiResponse({
    status: 404,
    description: 'Organization not found or collection does not exist',
  })
  async semanticSearch(
    @Req() req: { organization?: { id?: string; slug?: string } },
    @Body() searchDto: SemanticSearchDto,
  ) {
    // Prefer explicit industry, otherwise use tenant slug
    const collectionName = searchDto.industry || req.organization?.slug;
    if (!collectionName) {
      throw new HttpException(
        'Collection name (industry or tenant slug) is required.',
        HttpStatus.BAD_REQUEST,
      );
    }

    const startTime = Date.now();
    try {
      const results = await this.ragService.semanticSearch(
        collectionName,
        searchDto.query,
        searchDto.limit,
      );

      return {
        results,
        processingTime: Date.now() - startTime,
        query: searchDto.query,
      };
    } catch (error) {
      throw new HttpException(
        `Search failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Post('query')
  @ApiOperation({
    summary: 'Ask questions using RAG pipeline',
    description:
      'Combines semantic search with AI generation to provide comprehensive answers based on document knowledge base.',
  })
  @ApiHeader({
    name: 'x-tenant-id',
    description: 'Workspace/Organization Slug',
    required: true,
    example: 'org-123',
  })
  @ApiBody({ type: RAGQueryDto })
  @ApiResponse({
    status: 200,
    description: 'AI-generated answer with source documents',
    type: RAGResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid request parameters',
  })
  @ApiResponse({
    status: 404,
    description: 'Organization not found or no relevant documents',
  })
  @ApiResponse({
    status: 503,
    description: 'AI service unavailable',
  })
  async queryWithRAG(
    @Req()
    req: {
      organization?: { id?: string; slug?: string };
      user?: { id?: string };
      ip?: string;
      headers?: { 'user-agent'?: string };
    },
    @Body() queryDto: RAGQueryDto,
  ): Promise<RAGResponseDto> {
    const orgId = req.organization?.id;
    if (!orgId) {
      throw new HttpException(
        'Organization not found in request.',
        HttpStatus.BAD_REQUEST,
      );
    }

    // Use provided industry (collection) if present, otherwise tenant slug
    const collectionName = queryDto.industry || req.organization?.slug;
    if (!collectionName) {
      throw new HttpException(
        'Collection name (industry or tenant slug) is required for RAG queries',
        HttpStatus.BAD_REQUEST,
      );
    }

    try {
      const response = await this.ragService.queryWithRAG(
        collectionName,
        queryDto.query,
      );

      // Store query history in database
      try {
        const sourceDocuments = response.sources.map(
          (source) => source.payload.documentId,
        );
        const contextTokens = this.estimateTokenCount(
          response.sources.map((source) => source.payload.chunk).join(' '),
        );
        const answerTokens = this.estimateTokenCount(response.answer);

        await this.queryHistoryService.createQueryHistory({
          orgId,
          userId: req.user?.id,
          question: queryDto.query,
          answer: response.answer,
          confidence: response.confidence,
          sourceDocuments: [...new Set(sourceDocuments)],
          contextTokens,
          processingTimeMs: response.processingTime,
          totalTokensUsed: contextTokens + answerTokens,
          ipAddress: req.ip,
          userAgent: req.headers?.['user-agent'],
        });
      } catch (historyError) {
        // Log error but don't fail the main request
        console.error('Failed to store query history:', historyError);
      }

      return response;
    } catch (error) {
      throw new HttpException(
        `Query processing failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Post('query-api')
  @ApiOperation({
    summary: 'Ask questions api for widgets',
    description:
      'Combines semantic search with AI generation to provide comprehensive answers based on document knowledge base. Uses tenant ID for organization access.',
  })
  @ApiHeader({
    name: 'x-tenant-id',
    description: 'Workspace/Organization Slug',
    required: true,
    example: 'user-123',
  })
  @ApiHeader({
    name: 'x-api-key',
    description: 'API Key for authentication (format: rk_...)',
    required: true,
    example: 'rk_1234567890abcdef...',
  })
  @ApiBody({ type: RAGQueryDto })
  @ApiResponse({
    status: 200,
    description: 'AI-generated answer with source documents',
    type: RAGResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid request parameters or missing headers',
  })
  @ApiResponse({
    status: 401,
    description: 'Invalid or missing API key',
  })
  @ApiResponse({
    status: 403,
    description: 'API key validation failed',
  })
  @ApiResponse({
    status: 404,
    description: 'Organization not found or no relevant documents',
  })
  @ApiResponse({
    status: 503,
    description: 'AI service unavailable',
  })
  async queryWithRAGApiKey(
    @Headers('x-tenant-id') tenantId: string,
    @Headers('x-api-key') apiKey: string,
    @Req()
    req: {
      ip?: string;
      headers?: { 'user-agent'?: string };
    },
    @Body() queryDto: RAGQueryDto,
  ): Promise<RAGResponseDto> {
    // Validate tenant ID
    if (!tenantId) {
      throw new HttpException(
        'Missing x-tenant-id header.',
        HttpStatus.BAD_REQUEST,
      );
    }

    // Validate API key
    if (!apiKey) {
      throw new HttpException(
        'Missing x-api-key header.',
        HttpStatus.BAD_REQUEST,
      );
    }

    try {
      // Validate API key and get organization info
      const { orgId } = await this.apiKeyService.validateApiKey(
        tenantId,
        apiKey,
      );

      // Use explicit industry if provided, otherwise tenantId (slug) as collection
      const collectionName = queryDto.industry || tenantId;

      // Execute RAG query
      const response = await this.ragService.queryWithRAG(
        collectionName,
        queryDto.query,
      );

      // Store query history in database
      try {
        const sourceDocuments = response.sources.map(
          (source) => source.payload.documentId,
        );
        const contextTokens = this.estimateTokenCount(
          response.sources.map((source) => source.payload.chunk).join(' '),
        );
        const answerTokens = this.estimateTokenCount(response.answer);

        await this.queryHistoryService.createQueryHistory({
          orgId,
          userId: undefined, // No user ID for API key access
          question: queryDto.query,
          answer: response.answer,
          confidence: response.confidence,
          sourceDocuments: [...new Set(sourceDocuments)],
          contextTokens,
          processingTimeMs: response.processingTime,
          totalTokensUsed: contextTokens + answerTokens,
          ipAddress: req.ip,
          userAgent: req.headers?.['user-agent'],
        });
      } catch (historyError) {
        // Log error but don't fail the main request
        console.error('Failed to store query history:', historyError);
      }

      return response;
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }
      throw new HttpException(
        `Query processing failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * Estimate token count for text (rough approximation)
   * @param text Input text
   * @returns Estimated token count
   */
  private estimateTokenCount(text: string): number {
    // Rough estimation: ~4 characters per token for English text
    return Math.ceil(text.length / 4);
  }

  @Get('collections')
  @ApiOperation({
    summary: 'List available document collections',
    description:
      'Returns all available collections (organizations) in the vector database.',
  })
  @ApiHeader({
    name: 'x-tenant-id',
    description: 'Workspace/Organization Slug',
    required: true,
    example: 'org-123',
  })
  @ApiResponse({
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
  })
  async getCollections() {
    try {
      const collections = await this.ragService.getAvailableCollections();
      return { collections };
    } catch (error) {
      throw new HttpException(
        `Failed to get collections: ${error instanceof Error ? error.message : 'Unknown error'}`,
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Get('collections/:orgId/info')
  @ApiOperation({
    summary: 'Get collection information',
    description:
      'Returns detailed information about a specific collection including vector count.',
  })
  @ApiParam({
    name: 'orgId',
    description: 'Organization ID (collection name)',
    example: 'org-123',
  })
  @ApiResponse({
    status: 200,
    description: 'Collection information',
    type: CollectionInfoDto,
  })
  @ApiResponse({
    status: 404,
    description: 'Collection not found',
  })
  async getCollectionInfo(@Param('orgId') orgId: string) {
    try {
      const info = await this.ragService.getCollectionInfo(orgId);
      return info;
    } catch (error) {
      throw new HttpException(
        `Failed to get collection info: ${error instanceof Error ? error.message : 'Unknown error'}`,
        HttpStatus.NOT_FOUND,
      );
    }
  }

  @Delete('documents/:documentId/vectors')
  @ApiOperation({
    summary: 'Delete vectors for a specific document',
    description:
      'Removes all vector embeddings associated with a particular document.',
  })
  @ApiHeader({
    name: 'x-tenant-id',
    description: 'Workspace/Organization Slug',
    required: true,
    example: 'org-123',
  })
  @ApiParam({
    name: 'documentId',
    description: 'Document ID to delete vectors for',
    example: 'doc_123',
  })
  @ApiResponse({
    status: 200,
    description: 'Vectors deleted successfully',
    schema: {
      type: 'object',
      properties: {
        message: { type: 'string', example: 'Vectors deleted successfully' },
        deletedCount: { type: 'number', example: 1 },
      },
    },
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid request parameters',
  })
  @ApiResponse({
    status: 404,
    description: 'Document or organization not found',
  })
  async deleteDocumentVectors(
    @Req() req: { organization?: { id?: string } },
    @Param('documentId') documentId: string,
  ) {
    const orgId = req.organization?.id;
    if (!orgId) {
      throw new HttpException(
        'Organization not found in request.',
        HttpStatus.BAD_REQUEST,
      );
    }

    try {
      const deletedCount = await this.ragService.deleteDocumentVectors(
        orgId,
        documentId,
      );
      return {
        message: 'Vectors deleted successfully',
        deletedCount,
      };
    } catch (error) {
      throw new HttpException(
        `Failed to delete vectors: ${error instanceof Error ? error.message : 'Unknown error'}`,
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Get('health')
  @ApiOperation({
    summary: 'Health check for RAG services',
    description: 'Checks the status of Qdrant, Ollama, and required AI models.',
  })
  @ApiResponse({
    status: 200,
    description: 'Health status of all services',
    type: HealthCheckDto,
  })
  async healthCheck() {
    try {
      const health = await this.ragService.healthCheck();
      return health;
    } catch (error) {
      throw new HttpException(
        `Health check failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  // Additional endpoints for advanced functionality

  @Get('collections/:orgId/stats')
  @ApiOperation({
    summary: 'Get collection statistics',
    description:
      'Returns detailed statistics about documents and vectors in a collection.',
  })
  @ApiParam({
    name: 'orgId',
    description: 'Organization ID (collection name)',
    example: 'org-123',
  })
  @ApiQuery({
    name: 'includeDocuments',
    description: 'Include document breakdown in statistics',
    required: false,
    type: Boolean,
    example: false,
  })
  @ApiResponse({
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
  })
  async getCollectionStats(
    @Param('orgId') orgId: string,
    @Query('includeDocuments') includeDocuments: boolean = false,
  ) {
    try {
      // This is a placeholder for advanced statistics
      // You can extend the RAGService to include these methods
      const info = await this.ragService.getCollectionInfo(orgId);

      const stats = {
        totalVectors: info.vectorsCount,
        uniqueDocuments: Math.ceil(info.vectorsCount / 100), // Estimated
        avgVectorsPerDocument: 100, // Estimated
        collectionSize: `${(info.vectorsCount * 0.03).toFixed(1)} MB`, // Estimated
        lastUpdated: new Date().toISOString(),
        status: info.status,
      };

      // Include additional document details if requested
      if (includeDocuments) {
        return {
          ...stats,
          documentsBreakdown: {
            message: 'Document breakdown feature coming soon',
            includeDocuments,
          },
        };
      }

      return stats;
    } catch (error) {
      throw new HttpException(
        `Failed to get collection stats: ${error instanceof Error ? error.message : 'Unknown error'}`,
        HttpStatus.NOT_FOUND,
      );
    }
  }
}
