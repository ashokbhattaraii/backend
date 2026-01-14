import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { UUID } from 'node:crypto';
import { CreateWebDocumentDto, UpdateWebDocumentDto } from './dto';
import {
  ApiCreateWebDocument,
  ApiDeleteWebDocument,
  ApiGetWebDocument,
  ApiListWebDocuments,
  ApiUpdateWebDocument,
} from './web-document.docs';
import { WebDocumentService } from './web-document.service';

@ApiTags('Web Documents')
@Controller('web-docs')
export class WebDocumentController {
  constructor(private readonly webDocumentService: WebDocumentService) {}

  @Post()
  @ApiCreateWebDocument()
  create(@Req() req: { workspace: { id: UUID } }, @Body() body: CreateWebDocumentDto) {
    return this.webDocumentService.createWebDocument(body.url, body.content, req.workspace.id);
  }

  @Get()
  @ApiListWebDocuments()
  findAll(@Req() req: { workspace: { id: UUID } }) {
    return this.webDocumentService.listWebDocuments(req.workspace.id);
  }

  @Get(':id')
  @ApiGetWebDocument()
  findOne(
    @Param('id', ParseUUIDPipe)
    documentId: UUID,
    @Req() req: { workspace: { id: UUID } },
  ) {
    return this.webDocumentService.getWebDocumentById(documentId, req.workspace.id);
  }

  @Patch(':id')
  @ApiUpdateWebDocument()
  updateWebDocument(
    @Param('id', ParseUUIDPipe)
    documentId: UUID,
    @Req() req: { workspace: { id: UUID } },
    @Body() body: UpdateWebDocumentDto,
  ) {
    return this.webDocumentService.updateWebDocument(documentId, req.workspace.id, body);
  }

  @Delete(':id')
  @ApiDeleteWebDocument()
  remove(
    @Param('id', ParseUUIDPipe)
    documentId: UUID,
    @Req() req: { workspace: { id: UUID } },
  ) {
    return this.webDocumentService.deleteWebDocument(documentId, req.workspace.id);
  }
}
