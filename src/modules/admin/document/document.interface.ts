import { FastifyRequest } from 'fastify/types/request';
import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty, MaxLength } from 'class-validator';

export class DocumentDto {
  id: string;
  workspaceId: string;
  fileName: string;
  url: string;
  driveFileId?: string;
  industry?: string;
  status: string;
  createdAt: Date;
  updatedAt: Date;
}

export class UploadResponseDto {
  message: string;
  filename: string;
  url: string;
  document: DocumentDto;
}

export interface FastifyMultipartFile {
  fieldname: string;
  filename: string;
  encoding: string;
  mimetype: string;
  file: NodeJS.ReadableStream & { truncated?: boolean };
  fields: Record<string, unknown>;
  _bufIndex?: number;
  value?: unknown;
}
export interface GDriveRequest extends FastifyRequest {
  fileName: string;
  driveFileId: string;
  industry?: string;
}

/**
 * DTO for file upload via multipart/form-data
 * Both file and industry are required
 */
export class UploadDocumentDto {
  @ApiProperty({
    description: 'Industry/sector name for categorizing the document',
    example: 'banking',
    required: true,
  })
  @IsNotEmpty({ message: 'Industry is required' })
  @IsString()
  @MaxLength(100, { message: 'Industry name must not exceed 100 characters' })
  industry: string;
}
