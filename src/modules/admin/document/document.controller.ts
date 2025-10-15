import {
  Controller,
  Delete,
  Get,
  Param,
  Post,
  HttpException,
  HttpStatus,
  Req,
  applyDecorators,
} from '@nestjs/common';
import { UseGuards as NestUseGuards } from '@nestjs/common';
import {
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiConsumes,
  ApiBody,
  ApiExtraModels,
  ApiOkResponse,
  ApiCreatedResponse,
  ApiHeader,
} from '@nestjs/swagger';
import { join, extname } from 'path';
import slugify from 'slugify';
import { createWriteStream, mkdirSync } from 'fs';
import { unlink } from 'fs/promises';
import { RolesGuard } from '../../../common/guards/role.guard';
import { AdminDocumentService } from './document.service';

class DocumentDto {
  id: string;
  workspaceId: string;
  fileName: string;
  url: string;
  driveFileId?: string;
  industry?: string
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

@ApiTags('Admin Document')
@ApiExtraModels(DocumentDto, UploadResponseDto)
@Controller('admin/docs')
@UseGuards(RolesGuard)
export class AdminDocumentController {
  constructor(private readonly documentService: AdminDocumentService) {}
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
      name: 'x-industry',
      description: 'Add Industry for categorizing the document',
      required: true,
      example: 'Banking',
    })
  @ApiCreatedResponse({
    description: 'File uploaded successfully.',
    type: UploadResponseDto,
  })
  @ApiResponse({ status: 400, description: 'Invalid file type or size.' })
  async uploadFile(
    @Req()
    req: {
      file: () => Promise<FastifyMultipartFile>;
    },
  ) {
    // Fastify file upload
    const mpFile = await req.file();
    if (!mpFile) {
      throw new HttpException('File is required.', HttpStatus.BAD_REQUEST);
    }
    if (mpFile.mimetype !== 'application/pdf') {
      throw new HttpException(
        'Only PDF files are allowed!',
        HttpStatus.BAD_REQUEST,
      );
    }
    if (mpFile.file.truncated) {
      throw new HttpException(
        'File too large. Max 10MB.',
        HttpStatus.BAD_REQUEST,
      );
    }
    // Sanitize and slugify filename
    const originalName = mpFile.filename || mpFile.fieldname || 'file';
    const name = originalName.replace(/\.[^/.]+$/, '');
    const ext = extname(originalName) || '.pdf';
    const safeName = slugify(name, {
      lower: true,
      strict: true,
    });
    const slugifiedName = `${safeName}-${Date.now()}${ext}`;

        // Determine industry: prefer provided industry field, then header x-industry, then query param, then 'misc'
        const providedindustry =
          (mpFile.fields && (mpFile.fields.industry as string)) ||
          ((req as any).headers && (req as any).headers['x-industry']) ||
          ((req as any).query && (req as any).query.industry) ||
          undefined;
        const rawindustry = providedindustry || 'misc';
        const industry = slugify(rawindustry, { lower: true, strict: true });
    
        // Ensure uploads/<industry> directory exists
        const destDir = join(process.cwd(), 'uploads', industry);
        try {
          mkdirSync(destDir, { recursive: true });
        } catch (err) {
          throw new HttpException(
            'Failed to create upload directory',
            HttpStatus.INTERNAL_SERVER_ERROR,
          );
        }
    
        const filePath = `uploads/${industry}/${slugifiedName}`;
    const absPath = join(process.cwd(), filePath);
    await new Promise((resolve, reject) => {
      const ws = createWriteStream(absPath);
      mpFile.file.pipe(ws);
      mpFile.file.on('end', resolve);
      mpFile.file.on('error', reject);
    });
    // Store document record
    const doc = await this.documentService.createDocument(
      originalName,
      filePath,
      industry,
    );
    return {
      message: 'File uploaded successfully',
      filename: originalName,
      url: filePath,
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
        industry: { type: 'string', example: 'dentistry' },
      },
      required: ['fileName', 'driveFileId', 'url'],
    },
  })

  @ApiCreatedResponse({
    description: 'Google Drive document registered.',
    type: UploadResponseDto,
  })
  async uploadDriveFile(
    @Req() req: { body: any; workspace?: { id?: string } },
  ) {
    const workspaceId = req.workspace?.id;
    if (!workspaceId) {
      throw new HttpException(
        'Organization not found in request.',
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
    // Accept industry from request body or x-industry header (optional)
    const providedIndustry = req.body?.industry || (req as any).headers?.['x-industry'];
    const rawindustry = providedIndustry || 'misc';
    const industry = slugify(rawindustry, { lower: true, strict: true });
    const doc = await this.documentService.createDocument(
      fileName,
      url,
      industry,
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
  @ApiOkResponse({
    description: 'List of files for the workspace.',
    schema: {
      type: 'array',
      items: { $ref: '#/components/schemas/DocumentDto' },
    },
  })
async getAllAdminDocuments() {
  return this.documentService.getAllAdminDocuments(); // or rename to getAllAdminDocuments
}

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a document by ID' })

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
    // Find the document
    const doc = await this.documentService.getDocumentById(id);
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
    await this.documentService.deleteDocument(id);
    return { message: 'Document deleted.' };
  }
}

interface FastifyMultipartFile {
  fieldname: string;
  filename: string;
  encoding: string;
  mimetype: string;
  file: NodeJS.ReadableStream & { truncated?: boolean };
  fields: Record<string, unknown>;
  _bufIndex?: number;
  value?: unknown;
}

function UseGuards(...guards: any[]) {
  // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
  return applyDecorators(NestUseGuards(...guards));
}
