import {
  Controller,
  Delete,
  Get,
  HttpException,
  HttpStatus,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  ApiCreateWebDocument,
  ApiDeleteWebDocument,
  ApiGetWebDocument,
  ApiListWebDocuments,
  ApiUpdateWebDocument,
} from './web-document.docs';
import { WebDocumentService } from './web-document.service';
import { WebDocumentDto } from './dto';
import { Webdocument } from '@prisma-client';

@ApiTags('Web Documents')
@Controller('web-docs')
export class WebDocumentController {
  constructor(private readonly webDocumentService: WebDocumentService) {}

  @Post()
  @ApiCreateWebDocument()
  async create(@Req() req: { body: WebDocumentDto; workspace: { id: string } }) {
    const workspaceId = req.workspace.id;
    const { url, content } = req.body;
    if (!workspaceId) {
      throw new HttpException('Workspace not found in request.', HttpStatus.BAD_REQUEST);
    }
    return this.webDocumentService.createWebDocument(url, content, workspaceId);
  }

  @Get()
  @ApiListWebDocuments()
  async findAll(@Req() req: { workspace: { id: string } }) {
    const workspaceId = req.workspace.id;
    if (!workspaceId) {
      throw new HttpException('Workspace not found in request.', HttpStatus.BAD_REQUEST);
    }
    return this.webDocumentService.listWebDocuments(workspaceId);
  }

  @Get(':id')
  @ApiGetWebDocument()
  async findOne(@Req() req: { params: { id: string }; workspace: { id: string } }) {
    const workspaceId = req.workspace.id;

    const { id } = req.params;
    if (!workspaceId) {
      throw new HttpException('Workspace not found in request.', HttpStatus.BAD_REQUEST);
    }
    return this.webDocumentService.getWebDocumentById(id);
  }

  @Patch(':id')
  @ApiUpdateWebDocument()
  async updateWebDocument(
    @Req() req: { params: { id: string }; workspace: { id: string }; body: Partial<Webdocument> },
  ) {
    const workspaceId = req.workspace.id;
    const { id } = req.params;
    if (!workspaceId) {
      throw new HttpException('Workspace not found in request.', HttpStatus.BAD_REQUEST);
    }
    return this.webDocumentService.updateWebDocument(id, workspaceId, req.body);
  }

  @Delete(':id')
  @ApiDeleteWebDocument()
  async remove(@Req() req: { params: { id: string }; workspace: { id: string } }) {
    const workspaceId = req.workspace.id;
    const { id } = req.params;
    if (!workspaceId) {
      throw new HttpException('Workspace not found in request.', HttpStatus.BAD_REQUEST);
    }
    return this.webDocumentService.deleteWebDocument(id, workspaceId);
  }
}
