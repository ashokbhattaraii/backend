import { Controller, Post, Body, Req, HttpException, HttpStatus } from '@nestjs/common';
import { EmbeddingService } from './embedding.service';
import { DocumentService } from '@modules/document/document.service';
import { EmbedPdfDto, EmbedWebDocsDto, UnembedDocumentDto, UnembedWebDocsDto } from './dto';
import { DocumentStatus } from '@prisma-client';
import {
  ApiTags,
  ApiOperation,
  ApiHeader,
  ApiBody,
  ApiResponse,
  ApiExtraModels,
} from '@nestjs/swagger';
import { WebDocumentService } from '@modules/web-documents/web-document.service';
import { ApiEmbedWebDocs, ApiUnembedWebDocs } from './embedding.docs';
import { UUID } from 'node:crypto';

@ApiTags('Embedding')
@ApiExtraModels(EmbedPdfDto, UnembedDocumentDto)
@Controller('embeddings')
export class EmbeddingController {
  constructor(
    private readonly embeddingService: EmbeddingService,
    private readonly documentService: DocumentService,
    private readonly webDocumentService: WebDocumentService,
  ) {}

  @Post()
  @ApiOperation({ summary: 'Embed a PDF and store its embeddings in Qdrant' })
  @ApiHeader({
    name: 'x-tenant-id',
    description: 'Workspace Slug Only',
    // required: true,
    example: 'workspace-123',
  })
  @ApiHeader({
    name: 'x-api-key',
    description: 'API Key for authentication',
    // required: false,
    example: 'your-api-key-here',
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
  async embedPdf(@Req() req: { workspace?: { id?: string } }, @Body() body: EmbedPdfDto) {
    const workspaceId = req.workspace?.id;
    if (!workspaceId) {
      throw new HttpException('Organization not found in request.', HttpStatus.BAD_REQUEST);
    }

    try {
      const document = await this.documentService.getDocumentById(body.documentId, workspaceId);

      if (!document || !document.url) {
        throw new HttpException('Document not found or missing file path.', HttpStatus.NOT_FOUND);
      }

      const { url } = document;
      if (typeof url !== 'string') {
        throw new HttpException('Document URL is invalid.', HttpStatus.BAD_REQUEST);
      }

      const meta = {
        fileName: document.fileName,
      };

      await this.embeddingService.embedPdfAndStore(workspaceId, url, body.documentId, meta);

      await this.documentService.updateDocumentStatus(body.documentId, DocumentStatus.PROCESSED);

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
  @ApiHeader({
    name: 'x-tenant-id',
    description: 'Workspace Slug Only',
    required: true,
    example: 'workspace-123',
  })
  @ApiHeader({
    name: 'x-api-key',
    description: 'API Key for authentication',
    // required: false,
    example: 'your-api-key-here',
  })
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
    @Req() req: { workspace?: { id?: string } },
    @Body() body: UnembedDocumentDto,
  ) {
    const workspaceId = req.workspace?.id;
    if (!workspaceId) {
      throw new HttpException('Organization not found in request.', HttpStatus.BAD_REQUEST);
    }

    try {
      // Check if document exists
      const document = await this.documentService.getDocumentById(body.documentId, workspaceId);

      if (!document) {
        throw new HttpException('Document not found.', HttpStatus.NOT_FOUND);
      }

      // Remove embeddings from Qdrant
      await this.embeddingService.removeDocumentEmbeddings(workspaceId, body.documentId);

      // Update document status to PENDING
      await this.documentService.updateDocumentStatus(body.documentId, DocumentStatus.PENDING);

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

  @Post('web-docs')
  @ApiEmbedWebDocs()
  async embedWebDocs(@Req() req: { workspace?: { id?: UUID } }, @Body() body: EmbedWebDocsDto) {
    try {
      const workspaceId = req.workspace?.id;
      const { documentId } = body;
      if (!workspaceId) {
        throw new HttpException('Organization not found in request.', HttpStatus.BAD_REQUEST);
      }

      const document = await this.webDocumentService.getWebDocumentById(documentId, workspaceId);

      if (!document) {
        throw new HttpException('Document not found.', HttpStatus.NOT_FOUND);
      }

      await this.embeddingService.embedWebContentAndStore(
        workspaceId,
        document?.url || '',
        document?.content || '',
        documentId,
      );

      await this.webDocumentService.updateWebDocument(documentId, workspaceId, {
        status: DocumentStatus.PROCESSED,
      });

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

  @Post('/web-docs/unembed')
  @ApiUnembedWebDocs()
  async unembedWebDocs(@Req() req: { workspace?: { id?: UUID } }, @Body() body: UnembedWebDocsDto) {
    try {
      const workspaceId = req.workspace?.id;
      const { documentId } = body;

      if (!workspaceId) {
        throw new HttpException('Organization not found in request.', HttpStatus.BAD_REQUEST);
      }

      // Check if document exists
      const document = await this.webDocumentService.getWebDocumentById(documentId, workspaceId);

      if (!document) {
        throw new HttpException('Document not found.', HttpStatus.NOT_FOUND);
      }

      // Remove embeddings from Qdrant
      await this.embeddingService.removeDocumentEmbeddings(workspaceId, documentId);

      // Update document status to PENDING
      await this.webDocumentService.updateWebDocument(documentId, workspaceId, {
        status: DocumentStatus.PENDING,
      });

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
