import { FastifyMultipartOptions } from '@fastify/multipart';
import {
  applyDecorators,
  Controller,
  Delete,
  Get,
  HttpException,
  HttpStatus,
  UseGuards as NestUseGuards,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import {
  ApiBody,
  ApiConsumes,
  ApiCreatedResponse,
  ApiExtraModels,
  ApiHeader,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { unlink } from 'fs/promises';
import { join } from 'path';
import { RolesGuard } from '../../common/guards/role.guard';
import { FastifyMultipartFile } from '../../common/types/multipart';
import {
  persistMultipartFile,
  requestMultipartFile,
  validateMultipartFile,
} from '../../common/utils/multipart-upload.util';
import { DocumentService } from './document.service';
import { getWorkspaceFilesDirPath } from 'src/common/utils/upload-path.util';

class DocumentDto {
  id: string;
  workspaceId: string;
  fileName: string;
  url: string;
  driveFileId?: string;
  status: string;
  createdAt: Date;
  updatedAt: Date;
}

class UploadResponseDto {
  message: string;
  filename: string;
  url: string;
  document: DocumentDto;
}

@ApiTags('Document')
@ApiExtraModels(DocumentDto, UploadResponseDto)
@Controller('docs')
@UseGuards(RolesGuard)
export class DocumentController {
  private static readonly PDF_SIZE_LABEL = '10MB';
  private static readonly PDF_MIME_TYPES = ['application/pdf'];

  constructor(private readonly documentService: DocumentService) {}
  @Post('upload')
  @ApiOperation({ summary: 'Upload a PDF document (max 10MB)' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
        },
      },
    },
  })
  @ApiHeader({
    name: 'x-tenant-id',
    description: 'Workspace Slug Only',
    required: true,
    example: 'workspace-123',
  })
  @ApiCreatedResponse({
    description: 'File uploaded successfully.',
    type: UploadResponseDto,
  })
  @ApiResponse({ status: 400, description: 'Invalid file type or size.' })
  @ApiResponse({
    status: 403,
    description: 'Demo workspace document limit exceeded (max 2 documents).',
  })
  async uploadFile(
    @Req()
    req: {
      file: (
        options?: FastifyMultipartOptions,
      ) => Promise<FastifyMultipartFile | undefined>;
      workspace?: { id?: string };
    },
  ) {
    // Get workspace ID first
    const workspaceId = req.workspace?.id;
    if (!workspaceId) {
      throw new HttpException(
        'Workspace not found in request.',
        HttpStatus.BAD_REQUEST,
      );
    }

    // Get workspace to retrieve orgId for proper folder structure
    const workspace =
      await this.documentService.getWorkspaceWithOrgId(workspaceId);
    if (!workspace || !workspace.orgId) {
      throw new HttpException(
        'Workspace or organization not found.',
        HttpStatus.BAD_REQUEST,
      );
    }

    // Request file
    const mpFile = await requestMultipartFile({
      fileRequestFn: req.file.bind(req),
    });

    // Validate file (presence and MIME type)
    const file = validateMultipartFile({
      file: mpFile,
      allowedMimeTypes: DocumentController.PDF_MIME_TYPES,
      resourceLabel: 'PDF document',
    });

    // Save file to disk
    const destinationDir = getWorkspaceFilesDirPath(
      workspace.orgId,
      workspaceId,
    );
    const { relativePath, originalName } = await persistMultipartFile({
      file,
      destinationDir,
      sizeLimitLabel: DocumentController.PDF_SIZE_LABEL,
      cleanupEmptyDirOnFailure: true,
    });

    // Store document record
    const doc = await this.documentService.createDocument(
      workspaceId,
      originalName,
      relativePath,
    );

    return {
      message: 'File uploaded successfully',
      filename: originalName,
      url: relativePath,
      document: doc,
    };
  }

  @Post('upload-drive')
  @ApiOperation({ summary: 'Register a Google Drive document' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        fileName: { type: 'string', example: 'internship-letter.docx.pdf' },
        driveFileId: { type: 'string', example: '1A2B3C4D5E6F7G8H9I0J' },
        url: {
          type: 'string',
          example:
            'https://drive.google.com/file/d/1A2B3C4D5E6F7G8H9I0J/view?usp=sharing',
        },
      },
      required: ['fileName', 'driveFileId', 'url'],
    },
  })
  @ApiHeader({
    name: 'x-tenant-id',
    description: 'Workspace Slug Only',
    required: true,
    example: 'workspace-123',
  })
  @ApiCreatedResponse({
    description: 'Google Drive document registered.',
    type: UploadResponseDto,
  })
  @ApiResponse({
    status: 403,
    description: 'Demo workspace document limit exceeded (max 2 documents).',
  })
  async uploadDriveFile(
    @Req() req: { body: any; workspace?: { id?: string } },
  ) {
    const workspaceId = req.workspace?.id;
    if (!workspaceId) {
      throw new HttpException(
        'Workspace not found in request.',
        HttpStatus.BAD_REQUEST,
      );
    }
    const { fileName, driveFileId, url } = req.body;
    if (!fileName || !driveFileId || !url) {
      throw new HttpException(
        'Missing required fields.',
        HttpStatus.BAD_REQUEST,
      );
    }
    const doc = await this.documentService.createDocument(
      workspaceId,
      fileName,
      url,
      driveFileId,
    );
    return {
      message: 'Google Drive document registered.',
      filename: fileName,
      url,
      document: doc,
    };
  }

  @Get()
  @ApiOperation({ summary: 'Get all files for the current workspace' })
  @ApiHeader({
    name: 'x-tenant-id',
    description: 'Workspace Slug Only',
    required: true,
    example: 'workspace-123',
  })
  @ApiOkResponse({
    description: 'List of files for the workspace.',
    schema: {
      type: 'array',
      items: { $ref: '#/components/schemas/DocumentDto' },
    },
  })
  async getAllFiles(@Req() req: { workspace?: { id?: string } }) {
    const workspaceId = req.workspace?.id;
    if (!workspaceId) {
      throw new HttpException(
        'Workspace not found in request.',
        HttpStatus.BAD_REQUEST,
      );
    }
    return this.documentService.getDocumentsByOrg(workspaceId);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a document by ID' })
  @ApiHeader({
    name: 'x-tenant-id',
    description: 'Workspace Slug Only',
    required: true,
    example: 'workspace-123',
  })
  @ApiOkResponse({
    description: 'Document deleted.',
    schema: {
      type: 'object',
      properties: {
        message: { type: 'string', example: 'Document deleted.' },
      },
    },
  })
  @ApiResponse({ status: 404, description: 'Document not found.' })
  async deleteDocument(
    @Param('id') id: string,
    @Req() req: { workspace?: { id?: string } },
  ) {
    const workspaceId = req.workspace?.id;
    if (!workspaceId) {
      throw new HttpException(
        'Workspace not found in request.',
        HttpStatus.BAD_REQUEST,
      );
    }
    // Find the document
    const doc = await this.documentService.getDocumentById(id, workspaceId);
    if (!doc) {
      throw new HttpException('Document not found.', HttpStatus.NOT_FOUND);
    }
    // Delete file from storage
    if (doc.url) {
      try {
        await unlink(join(process.cwd(), doc.url as string));
      } catch {
        // File may not exist, ignore
      }
    }
    // Delete from database
    await this.documentService.deleteDocument(id, workspaceId);
    return { message: 'Document deleted.' };
  }

  @Get('industry-docs')
  @ApiOperation({
    summary: 'Get documents filtered by industry ( workspaceId = null)',
  })
  @ApiOkResponse({
    description: 'List of documents filtered by industry',
  })
  @ApiHeader({
    name: 'x-tenant-id',
    description: 'Workspace Slug Only',
    required: true,
    example: 'workspace-123',
  })
  @ApiQuery({
    name: 'industry',
    required: false,
    description: 'Comma-separated industries to filter documents',
    type: String,
  })
  async getDocumentsByIndustry(
    @Req() req: { workspace?: { id?: string } },
    @Query('industry') industry?: string,
  ) {
    const workspaceId = req.workspace?.id;
    return this.documentService.getDocumentsByIndustry(industry, workspaceId);
  }

  @Patch(':documentId/toggle')
  @ApiOperation({
    summary:
      'Toggle document enabled/disabled status for a workspace (negative check)',
  })
  @ApiHeader({
    name: 'x-tenant-id',
    description: 'Workspace Slug Only',
    required: true,
    example: 'workspace-123',
  })
  @ApiOkResponse({
    description: 'Document status toggled successfully.',
    schema: {
      type: 'object',
      properties: {
        documentId: { type: 'string' },
        enabled: { type: 'boolean' },
        message: { type: 'string' },
      },
    },
  })
  async toggleDocumentStatus(
    @Param('documentId') documentId: string,
    @Req() req: { workspace?: { id?: string } },
  ) {
    const workspaceId = req.workspace?.id;
    if (!workspaceId) {
      throw new HttpException(
        'Workspace not found in request.',
        HttpStatus.BAD_REQUEST,
      );
    }

    return this.documentService.toggleDocumentStatus(workspaceId, documentId);
  }
}

function UseGuards(...guards: any[]) {
  // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
  return applyDecorators(NestUseGuards(...guards));
}
