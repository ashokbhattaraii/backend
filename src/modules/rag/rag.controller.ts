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
import { ApiTags, ApiExtraModels } from '@nestjs/swagger';
import { RAGService } from '@modules/rag/rag.service';
import { QueryHistoryService } from '@modules/query-history/query-history.service';
import { WorkspaceApiKeyService } from '@modules/workspace-api-key/workspace-api-key.service';
import {
  SemanticSearchDto,
  RAGQueryDto,
  DeleteDocumentVectorsDto,
  RAGResponseDto,
  SemanticSearchResponseDto,
  CollectionInfoDto,
  HealthCheckDto,
} from '@modules/rag/dto';
import {
  ApiSemanticSearch,
  ApiQueryWithRAG,
  ApiSectorRAG,
  ApiQueryWithRAGApiKey,
  ApiGetCollections,
  ApiGetCollectionInfo,
  ApiDeleteDocumentVectors,
  ApiHealthCheck,
} from '@modules/rag/rag.docs';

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
    private readonly apiKeyService: WorkspaceApiKeyService,
  ) {}

  @Post('search')
  @ApiSemanticSearch()
  async semanticSearch(
    @Req() req: { workspace?: { id?: string } },
    @Body() searchDto: SemanticSearchDto,
  ) {
    const workspaceId = req.workspace?.id;
    if (!workspaceId) {
      throw new HttpException('Organization not found in request.', HttpStatus.BAD_REQUEST);
    }

    const startTime = Date.now();
    try {
      const results = await this.ragService.semanticSearch(
        workspaceId,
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
  @ApiQueryWithRAG()
  async queryWithRAG(
    @Req()
    req: {
      workspace?: { id?: string };
      user?: { id?: string };
      ip?: string;
      headers?: { 'user-agent'?: string };
    },
    @Body() queryDto: RAGQueryDto,
  ): Promise<RAGResponseDto> {
    const workspaceId = req.workspace?.id;
    if (!workspaceId) {
      throw new HttpException('Workspace not found in request.', HttpStatus.BAD_REQUEST);
    }

    try {
      const response = await this.ragService.queryWithRAG(workspaceId, queryDto.query);

      // Store query history in database
      try {
        const sourceDocuments = response.sources.map((source) => source.payload.documentId);
        const contextTokens = this.estimateTokenCount(
          response.sources.map((source) => source.payload.chunk).join(' '),
        );
        const answerTokens = this.estimateTokenCount(response.answer);
        const totalTokensUsed = response.totalTokensUsed ?? contextTokens + answerTokens;
        const cost = response.costUsd;
        await this.queryHistoryService.createQueryHistory({
          workspaceId,
          userId: req.user?.id,
          question: queryDto.query,
          answer: response.answer,
          confidence: response.confidence,
          sourceDocuments: [...new Set(sourceDocuments)],
          contextTokens,
          processingTimeMs: response.processingTime,
          totalTokensUsed,
          cost,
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

  @Post('industry')
  @ApiSectorRAG()
  async sectorRAG(
    @Body() queryDto: RAGQueryDto,
    @Query('sector') industry: string,
    @Req()
    req: {
      ip?: string;
      headers?: { 'user-agent'?: string };
    },
  ): Promise<RAGResponseDto> {
    if (!industry) {
      throw new HttpException('Industry not found in request.', HttpStatus.BAD_REQUEST);
    }

    try {
      const response = await this.ragService.sectorRag(industry, queryDto.query);

      // Store query history in database
      try {
        const sourceDocuments = response.sources.map((source) => source.payload.documentId);
        const contextTokens = this.estimateTokenCount(
          response.sources.map((source) => source.payload.chunk).join(' '),
        );
        const answerTokens = this.estimateTokenCount(response.answer);
        const totalTokensUsed = response.totalTokensUsed ?? contextTokens + answerTokens;
        const cost = response.costUsd;

        await this.queryHistoryService.createQueryHistory({
          workspaceId: null,
          userId: null,
          question: queryDto.query,
          answer: response.answer,
          confidence: response.confidence,
          sourceDocuments: [...new Set(sourceDocuments)],
          contextTokens,
          processingTimeMs: response.processingTime,
          totalTokensUsed,
          cost,
          ipAddress: req.ip,
          userAgent: req.headers?.['user-agent'],
        });
      } catch (historyError) {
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
  @ApiQueryWithRAGApiKey()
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
    if (!tenantId) {
      throw new HttpException('Missing x-tenant-id header.', HttpStatus.BAD_REQUEST);
    }
    // Validate API key
    if (!apiKey) {
      throw new HttpException('Missing x-api-key header.', HttpStatus.BAD_REQUEST);
    }

    try {
      // Validate API key and get workspace info
      const { workspaceId } = await this.apiKeyService.validateApiKey(tenantId, apiKey);

      // Execute RAG query
      const response = await this.ragService.queryWithRAG(workspaceId, queryDto.query);

      // Store query history in database
      try {
        const sourceDocuments = response.sources.map((source) => source.payload.documentId);
        const contextTokens = this.estimateTokenCount(
          response.sources.map((source) => source.payload.chunk).join(' '),
        );
        const answerTokens = this.estimateTokenCount(response.answer);
        const totalTokensUsed = response.totalTokensUsed ?? contextTokens + answerTokens;
        const cost = response.costUsd;

        await this.queryHistoryService.createQueryHistory({
          workspaceId,
          userId: undefined, // No user ID for API key access
          question: queryDto.query,
          answer: response.answer,
          confidence: response.confidence,
          sourceDocuments: [...new Set(sourceDocuments)],
          contextTokens,
          processingTimeMs: response.processingTime,
          totalTokensUsed,
          cost,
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
  @ApiGetCollections()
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

  @Get('collections/:workspaceId/info')
  @ApiGetCollectionInfo()
  async getCollectionInfo(@Param('workspaceId') workspaceId: string) {
    try {
      const info = await this.ragService.getCollectionInfo(workspaceId);
      return info;
    } catch (error) {
      throw new HttpException(
        `Failed to get collection info: ${error instanceof Error ? error.message : 'Unknown error'}`,
        HttpStatus.NOT_FOUND,
      );
    }
  }

  @Delete('documents/:documentId/vectors')
  @ApiDeleteDocumentVectors()
  async deleteDocumentVectors(
    @Req() req: { workspace?: { id?: string } },
    @Param('documentId') documentId: string,
  ) {
    const workspaceId = req.workspace?.id;
    if (!workspaceId) {
      throw new HttpException('Organization not found in request.', HttpStatus.BAD_REQUEST);
    }

    try {
      const deletedCount = await this.ragService.deleteDocumentVectors(workspaceId, documentId);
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
  @ApiHealthCheck()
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
}
