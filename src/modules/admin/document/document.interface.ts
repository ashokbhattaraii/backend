import { FastifyRequest } from 'fastify/types/request';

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
