import { Controller, Delete, Get, Req, UseGuards } from '@nestjs/common';
import { Param, Post, HttpException, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiExtraModels } from '@nestjs/swagger';
import { join, extname } from 'path';
import slugify from 'slugify';
import { mkdirSync } from 'fs';
import { unlink, writeFile } from 'fs/promises';
import { RolesGuard } from '@common/guards/role.guard';
import { AdminDocumentService } from './document.service';
import {
  DocumentDto,
  UploadResponseDto,
  FastifyMultipartFile,
  GDriveRequest,
} from './document.interface';
import {
  ApiAllAdminDocuments,
  ApiDeleteDocument,
  ApiUploadDrive,
  ApiUploadFile,
} from './document.docs';
import { UploadDocumentDto } from './document.interface';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';

@ApiTags('Admin Document')
@ApiExtraModels(DocumentDto, UploadResponseDto, UploadDocumentDto)
@Controller('admin/docs')
@UseGuards(RolesGuard)
export class AdminDocumentController {
  constructor(private readonly documentService: AdminDocumentService) {}
  @Post('upload')
  @ApiUploadFile()
  async uploadFile(
    @Req()
    req: {
      file: () => Promise<FastifyMultipartFile>;
      parts: () => AsyncIterableIterator<FastifyMultipartFile>;
    },
  ) {
    let mpFile: FastifyMultipartFile | undefined;
    let fieldIndustry: string | undefined;
    let fileBuffer: Buffer | undefined;

    // Iterate through all multipart parts (both files and fields)
    for await (const part of req.parts()) {
      if ('file' in part && part.file) {
        // Check truncation before buffering
        const filePart = part as FastifyMultipartFile;
        if (filePart.file.truncated) {
          throw new HttpException('File too large. Max 10MB.', HttpStatus.BAD_REQUEST);
        }
        // Buffer the file so we can use it later
        try {
          fileBuffer = await (part as unknown as { toBuffer: () => Promise<Buffer> }).toBuffer();
          // Store the file metadata
          mpFile = filePart;
        } catch (error) {
          throw new HttpException(
            `Failed to read file: ${error instanceof Error ? error.message : 'Unknown error'}`,
            HttpStatus.INTERNAL_SERVER_ERROR,
          );
        }
      } else if (part.fieldname === 'industry') {
        try {
          const partValue = (part as unknown as { value?: string | Buffer }).value;
          if (typeof partValue === 'string') {
            fieldIndustry = partValue;
          } else if (Buffer.isBuffer(partValue)) {
            fieldIndustry = partValue.toString('utf-8');
          } else if (partValue === undefined && 'toBuffer' in part) {
            const buffer = await (
              part as unknown as { toBuffer: () => Promise<Buffer> }
            ).toBuffer();
            fieldIndustry = buffer.toString('utf-8');
          }
        } catch (error) {
          // Log error but continue - we'll validate later
          console.warn('Error reading industry field:', error);
        }
      }
    }

    // Validate file
    if (!mpFile) {
      throw new HttpException('File is required.', HttpStatus.BAD_REQUEST);
    }
    if (mpFile.mimetype !== 'application/pdf') {
      throw new HttpException('Only PDF files are allowed!', HttpStatus.BAD_REQUEST);
    }

    // Validate industry field
    if (!fieldIndustry) {
      throw new HttpException('Industry is required.', HttpStatus.BAD_REQUEST);
    }

    // Validate industry using DTO
    const dto = plainToInstance(UploadDocumentDto, { industry: fieldIndustry });
    const errors = await validate(dto);
    if (errors.length > 0) {
      const errorMessages = errors.map((e) => Object.values(e.constraints || {}).join(', '));
      throw new HttpException(
        `Validation failed: ${errorMessages.join('; ')}`,
        HttpStatus.BAD_REQUEST,
      );
    }

    // Get validated industry from DTO
    const rawindustry = dto.industry;
    const industry = slugify(rawindustry, { lower: true, strict: true });

    // Sanitize and slugify filename
    const originalName = mpFile.filename || mpFile.fieldname || 'file';
    const name = originalName.replace(/\.[^/.]+$/, '');
    const ext = extname(originalName) || '.pdf';
    const safeName = slugify(name, {
      lower: true,
    });
    const slugifiedName = `${safeName}-${Date.now()}${ext}`;

    // Ensure uploads/<industry> directory exists
    const destDir = join(process.cwd(), 'uploads', industry);
    try {
      mkdirSync(destDir, { recursive: true });
    } catch {
      throw new HttpException(
        'Failed to create upload directory',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }

    const filePath = `uploads/${industry}/${slugifiedName}`;
    const absPath = join(process.cwd(), filePath);

    // Write the buffered file to disk
    if (!fileBuffer) {
      throw new HttpException('File buffer is missing.', HttpStatus.INTERNAL_SERVER_ERROR);
    }
    try {
      await writeFile(absPath, fileBuffer);
    } catch (error) {
      throw new HttpException(
        `Failed to write file to disk: ${error instanceof Error ? error.message : 'Unknown error'}`,
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
    // Store document record
    const doc = await this.documentService.createDocument(originalName, filePath, industry);
    return {
      message: 'File uploaded successfully',
      filename: originalName,
      url: filePath,
      document: doc,
    };
  }

  @Post('upload-drive')
  @ApiUploadDrive()
  async uploadDriveFile(@Req() req: { body: GDriveRequest; workspace?: { id?: string } }) {
    const workspaceId = req.workspace?.id;
    if (!workspaceId) {
      throw new HttpException('Organization not found in request.', HttpStatus.BAD_REQUEST);
    }
    const { fileName, driveFileId, url } = req.body;
    if (!fileName || !driveFileId || !url) {
      throw new HttpException('Missing required fields.', HttpStatus.BAD_REQUEST);
    }
    // Accept industry from request body or x-industry header (optional)
    const providedIndustry: string = req.body?.industry || 'misc';
    const industry = slugify(providedIndustry, { lower: true, strict: true });
    const doc = await this.documentService.createDocument(fileName, url, industry, driveFileId);
    return {
      message: 'Google Drive document registered.',
      filename: fileName,
      url,
      document: doc,
    };
  }

  @Get()
  @ApiAllAdminDocuments()
  async getAllAdminDocuments() {
    return this.documentService.getAllAdminDocuments();
  }

  @Delete(':id')
  @ApiDeleteDocument()
  async deleteDocument(@Param('id') id: string) {
    const doc = await this.documentService.getDocumentById(id);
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
    await this.documentService.deleteDocument(id);
    return { message: 'Document deleted.' };
  }
}
