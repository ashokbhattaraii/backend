import {
  Controller,
  Post,
  Body,
  Req,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { EmbeddingService } from './embedding.service';
import { DocumentService } from '../document/document.service';
import { EmbedPdfDto } from './dto';
import { DocumentStatus } from '@prisma/client';
import {
  ApiTags,
  ApiOperation,
  ApiHeader,
  ApiBody,
  ApiResponse,
  ApiExtraModels,
} from '@nestjs/swagger';
import { AdminDocumentService } from '../admin/document/document.service';

@ApiTags('Embedding')
@ApiExtraModels(EmbedPdfDto)
@Controller('embeddings')
export class EmbeddingController {
  constructor(
    private readonly embeddingService: EmbeddingService,
    private readonly documentService: DocumentService,
    private readonly documentServiceAdmin: AdminDocumentService,
  ) {}

  @Post()
  @ApiOperation({ summary: 'Embed a PDF and store its embeddings in Qdrant' })
  @ApiHeader({
    name: 'x-tenant-id',
    description: 'Workspace/Organization Slug',
    required: true,
    example: 'org-123',
  })
  @ApiBody({ type: EmbedPdfDto })
  @ApiResponse({
    status: 200,
    description: 'Embedding completed',
    schema: { example: { status: 'completed' } },
  })
  @ApiResponse({
    status: 400,
    description: 'Bad request - Invalid document or empty PDF',
  })
  @ApiResponse({
    status: 404,
    description: 'Document or PDF file not found',
  })
  @ApiResponse({
    status: 500,
    description: 'Internal server error during embedding process',
  })
  @ApiResponse({
    status: 503,
    description: 'Embedding service unavailable - Check Ollama service',
  })
  async embedPdf(
    @Req() req: { organization?: { id?: string } },
    @Body() body: EmbedPdfDto,
  ) {
    const orgId = req.organization?.id;
    if (!orgId) {
      throw new HttpException(
        'Organization not found in request.',
        HttpStatus.BAD_REQUEST,
      );
    }

    try {
      const document = await this.documentService.getDocumentById(
        body.documentId,
        orgId,
      );

      if (!document || !document.url) {
        throw new HttpException(
          'Document not found or missing file path.',
          HttpStatus.NOT_FOUND,
        );
      }

      const { url } = document;
      if (typeof url !== 'string') {
        throw new HttpException(
          'Document URL is invalid.',
          HttpStatus.BAD_REQUEST,
        );
      }

      const meta = {
        fileName: document.fileName,
      };

      await this.embeddingService.embedPdfAndStore(
        orgId,
        url,
        body.documentId,
        meta,
      );

      await this.documentService.updateDocumentStatus(
        body.documentId,
        DocumentStatus.PROCESSED,
      );

      return {
        status: 'completed',
        message: 'Document successfully embedded and stored',
      };
    } catch (error) {
      // If it's already an HttpException from the service, re-throw it
      if (error instanceof HttpException) {
        throw error;
      }

      // Handle any unexpected errors
      throw new HttpException(
        'An unexpected error occurred during the embedding process',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

    @Post('admin')
  @ApiOperation({ summary: 'Embed a PDF and store its embeddings in Qdrant' })

  @ApiResponse({
    status: 200,
    description: 'Embedding completed',
    schema: { example: { status: 'completed' } },
  })
  @ApiResponse({
    status: 400,
    description: 'Bad request - Invalid document or empty PDF',
  })
  @ApiResponse({
    status: 404,
    description: 'Document or PDF file not found',
  })
  @ApiResponse({
    status: 500,
    description: 'Internal server error during embedding process',
  })
  @ApiResponse({
    status: 503,
    description: 'Embedding service unavailable - Check Ollama service',
  })
  async embedPdfAdmin(
    @Req() req: { organization?: { id?: string } },
    @Body() body: EmbedPdfDto,
  ) {
    const orgId = req.organization?.id || 'admin';

    try {
        console.log('[Controller] Fetching document from DocumentService', body.documentId);

      const document = await this.documentServiceAdmin.getDocumentById(
        body.documentId,
      );
        console.log('[Controller] Document fetched:', document);


      if (!document || !document.url) {
        throw new HttpException(
          'Document not found or missing file path.',
          HttpStatus.NOT_FOUND,
        );
      }

      const { url } = document;
      if (typeof url !== 'string') {
        throw new HttpException(
          'Document URL is invalid.',
          HttpStatus.BAD_REQUEST,
        );
      }

      const meta = {
        fileName: document.fileName,
      };

      await this.embeddingService.embedPdfAndStore(
        orgId,
        url,
        body.documentId,
        meta,
      );
      console.log('[Controller] Successfully called embedPdfAndStore');

      await this.documentService.updateDocumentStatus(
        body.documentId,
        DocumentStatus.PROCESSED,
      );
        console.log('[Controller] Document status updated');

      return {
        status: 'completed',
        message: 'Document successfully embedded and stored',
      };
    } catch (error) {
      // If it's already an HttpException from the service, re-throw it
      if (error instanceof HttpException) {
        throw error;
      }

      // Handle any unexpected errors
      throw new HttpException(
        'An unexpected error occurred during the embedding process',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }
}
