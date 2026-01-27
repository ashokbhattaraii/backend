import { FastifyMultipartOptions } from '@fastify/multipart';
import { Controller, Delete, Get, HttpException, HttpStatus } from '@nestjs/common';
import { UseGuards, Param, Patch, Post, Query, Req } from '@nestjs/common';
import { ApiExtraModels, ApiTags } from '@nestjs/swagger';
import { unlink } from 'fs/promises';
import { join } from 'path';
import { RolesGuard } from '@common/guards/role.guard';
import { FastifyMultipartFile } from '@common/types/multipart';
import {
  persistMultipartFile,
  requestMultipartFile,
  validateMultipartFile,
} from '@common/utils/multipart-upload.util';
import { DocumentService } from './document.service';
import { getWorkspaceFilesDirPath } from '@common/utils/upload-path.util';
import { DocumentDto, GDriveRequest, UploadResponseDto } from './document.interface';
import {
  ApiAllFiles,
  ApiDeleteDoc,
  ApiDocToggle,
  ApiIndustryDocs,
  ApiUploadDoc,
  ApiUploadDriveDoc,
} from './document.docs';

@ApiTags('Document')
@ApiExtraModels(DocumentDto, UploadResponseDto)
@Controller('docs')
@UseGuards(RolesGuard)
export class DocumentController {
  private static readonly PDF_SIZE_LABEL = '10MB';
  private static readonly PDF_MIME_TYPES = ['application/pdf'];
  constructor(private readonly documentService: DocumentService) {}
  @Post('upload')
  @ApiUploadDoc()
  async uploadFile(
    @Req()
    req: {
      file: (options?: FastifyMultipartOptions) => Promise<FastifyMultipartFile | undefined>;
      workspace?: { id?: string };
    },
  ) {
    // Get workspace ID first
    const workspaceId = req.workspace?.id;
    console.log('woekspaceid:', workspaceId);
    if (!workspaceId) {
      throw new HttpException('Workspace not found in request.', HttpStatus.BAD_REQUEST);
    }
    // Get workspace to retrieve orgId for proper folder structure
    const workspace = await this.documentService.getWorkspaceWithOrgId(workspaceId);
    if (!workspace || !workspace.orgId) {
      throw new HttpException('Workspace or organization not found.', HttpStatus.BAD_REQUEST);
    }
    // Request file
    const mpFile = await requestMultipartFile({
      fileRequestFn: (opts?: FastifyMultipartOptions) => req.file(opts),
    });
    // Validate file (presence and MIME type)
    const file = validateMultipartFile({
      file: mpFile,
      allowedMimeTypes: DocumentController.PDF_MIME_TYPES,
      resourceLabel: 'PDF document',
    });
    // Save file to disk
    const destinationDir = getWorkspaceFilesDirPath(workspace.orgId, workspaceId);
    const { relativePath, originalName } = await persistMultipartFile({
      file,
      destinationDir,
      sizeLimitLabel: DocumentController.PDF_SIZE_LABEL,
      cleanupEmptyDirOnFailure: true,
    });
    // Store document record
    const doc = await this.documentService.createDocument(workspaceId, originalName, relativePath);
    return {
      message: 'File uploaded successfully',
      filename: originalName,
      url: relativePath,
      document: doc,
    };
  }

  @Post('upload-drive')
  @ApiUploadDriveDoc()
  async uploadDriveFile(@Req() req: { body: GDriveRequest; workspace?: { id?: string } }) {
    const workspaceId = req.workspace?.id;
    if (!workspaceId) {
      throw new HttpException('Workspace not found in request.', HttpStatus.BAD_REQUEST);
    }
    const { fileName, driveFileId, url } = req.body;
    if (!fileName || !driveFileId || !url) {
      throw new HttpException('Missing required fields.', HttpStatus.BAD_REQUEST);
    }
    const doc = await this.documentService.createDocument(workspaceId, fileName, url, driveFileId);
    return {
      message: 'Google Drive document registered.',
      filename: fileName,
      url,
      document: doc,
    };
  }

  @Get()
  @ApiAllFiles()
  async getAllFiles(@Req() req: { workspace?: { id?: string } }) {
    const workspaceId = req.workspace?.id;
    if (!workspaceId) {
      throw new HttpException('Workspace not found in request.', HttpStatus.BAD_REQUEST);
    }
    return this.documentService.getDocumentsByOrg(workspaceId);
  }

  @Delete(':id')
  @ApiDeleteDoc()
  async deleteDocument(@Param('id') id: string, @Req() req: { workspace?: { id?: string } }) {
    const workspaceId = req.workspace?.id;
    if (!workspaceId) {
      throw new HttpException('Workspace not found in request.', HttpStatus.BAD_REQUEST);
    }
    // Find the document
    const doc = await this.documentService.getDocumentById(id, workspaceId);
    if (!doc) {
      throw new HttpException('Document not found.', HttpStatus.NOT_FOUND);
    }
    // Delete file from storage
    if (doc.url) {
      try {
        await unlink(join(process.cwd(), doc.url));
      } catch {
        // File may not exist, ignore
      }
    }
    // Delete from database
    await this.documentService.deleteDocument(id, workspaceId);
    return { message: 'Document deleted.' };
  }

  @Get('industry-docs')
  @ApiIndustryDocs()
  async getDocumentsByIndustry(
    @Req() req: { workspace?: { id?: string } },
    @Query('industry') industry?: string,
  ) {
    const workspaceId = req.workspace?.id;
    return this.documentService.getDocumentsByIndustry(industry, workspaceId);
  }

  @Patch(':documentId/toggle')
  @ApiDocToggle()
  async toggleDocumentStatus(
    @Param('documentId') documentId: string,
    @Req() req: { workspace?: { id?: string } },
  ) {
    const workspaceId = req.workspace?.id;
    if (!workspaceId) {
      throw new HttpException('Workspace not found in request.', HttpStatus.BAD_REQUEST);
    }

    return this.documentService.toggleDocumentStatus(workspaceId, documentId);
  }
}
