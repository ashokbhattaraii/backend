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

@ApiTags('Embedding')
@ApiExtraModels(EmbedPdfDto)
@Controller('embeddings')
export class EmbeddingController {
  constructor(
    private readonly embeddingService: EmbeddingService,
    private readonly documentService: DocumentService,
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
    const document = await this.documentService.getDocumentById(
      body.documentId,
      orgId,
    );

    if (!document || !document.url) {
      throw new HttpException(
        'Document not found or missing file path.',
        HttpStatus.BAD_REQUEST,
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
      summary: 'Rumsan Handbook details',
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
    return { status: 'completed' };
  }
}
