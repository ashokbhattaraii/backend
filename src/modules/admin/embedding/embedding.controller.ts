import {
  Controller,
  Post,
  Body,
  Req,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { AdminEmbeddingService } from './embedding.service';
import { AdminDocumentService } from '../document/document.service';
import { EmbedPdfDto, UnembedDocumentDto } from './dto';
import { DocumentStatus } from '@prisma/client';
import {
  ApiTags,
  ApiOperation,
  ApiHeader,
  ApiBody,
  ApiResponse,
  ApiExtraModels,
} from '@nestjs/swagger';

@ApiTags('Admin Embedding')
@ApiExtraModels(EmbedPdfDto, UnembedDocumentDto)
@Controller('admin/embeddings')
export class AdminEmbeddingController {
  constructor(
    private readonly embeddingService: AdminEmbeddingService,
    private readonly adminDocumentService: AdminDocumentService,
  ) {}


    @Post()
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

      const document = await this.adminDocumentService.getDocumentById(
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

      await this.adminDocumentService.updateDocumentStatus(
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

  @Post('unembed')
  @ApiOperation({ summary: 'Remove embeddings for a document from Qdrant' })

  @ApiBody({ type: UnembedDocumentDto })
  @ApiResponse({
    status: 200,
    description: 'Unembed completed successfully',
    schema: {
      example: {
        status: 'completed',
        message: 'Document embeddings successfully removed',
      },
    },
  })
  @ApiResponse({
    status: 400,
    description: 'Bad request - Invalid document ID',
  })
  @ApiResponse({
    status: 404,
    description: 'Document not found',
  })
  @ApiResponse({
    status: 500,
    description: 'Internal server error during unembed process',
  })
  async unembedDocument(
    @Req() req: { organization?: { id?: string } },
    @Body() body: UnembedDocumentDto,
  ) {
    const orgId = req.organization?.id || 'admin';
    console.log('[Controller] Unembed request for document:', orgId);

    try {
      // Check if document exists
      const document = await this.adminDocumentService.getDocumentById(
        body.documentId,
      );
      console.log('[Controller] Document fetched for unembed:', document);

      if (!document) {
        throw new HttpException('Document not found.', HttpStatus.NOT_FOUND);
      }

      // Remove embeddings from Qdrant
      await this.embeddingService.removeDocumentEmbeddings(
        orgId,
        body.documentId,
      );

      console.log(`[Controller] About to unembed document: ${body.documentId} for org: ${orgId}`);

try {
  await this.embeddingService.removeDocumentEmbeddings(orgId, body.documentId);
  console.log(`[Controller] Successfully unembedded document: ${body.documentId}`);
} catch (error) {
  console.error(`[Controller] Failed to unembed document: ${body.documentId}`, error);
  throw error; // re-throw to keep the original behavior
}

      // Update document status to PENDING
      await this.adminDocumentService.updateDocumentStatus(
        body.documentId,
        DocumentStatus.PENDING,
      );

      return {
        status: 'completed',
        message: 'The document has been removed from the knowledge base.',
      };
    } catch (error) {
      // If it's already an HttpException from the service, re-throw it
      if (error instanceof HttpException) {
        throw error;
      }

      // Handle any unexpected errors
      throw new HttpException(
        'An unexpected error occurred during the unembed process',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }
}
