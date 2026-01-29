import { applyDecorators } from '@nestjs/common';
import {
  ApiBody,
  ApiConsumes,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
} from '@nestjs/swagger';
import { UploadResponseDto } from './document.interface';

export const ApiUploadFile = () =>
  applyDecorators(
    ApiOperation({ summary: 'Upload a PDF document (max 10MB)' }),
    ApiConsumes('multipart/form-data'),
    ApiBody({
      schema: {
        type: 'object',
        properties: {
          file: {
            type: 'string',
            format: 'binary',
            description: 'PDF file to upload (max 10MB)',
          },
          industry: {
            type: 'string',
            description: 'Industry/sector name for categorizing the document',
            example: 'banking',
            maxLength: 100,
          },
        },
        required: ['file', 'industry'],
      },
    }),
    ApiCreatedResponse({
      description: 'File uploaded successfully.',
      type: UploadResponseDto,
    }),
    ApiResponse({ status: 400, description: 'Invalid file type, size, or validation error.' }),
  );

export const ApiUploadDrive = () =>
  applyDecorators(
    ApiOperation({ summary: 'Register a Google Drive document' }),
    ApiBody({
      schema: {
        type: 'object',
        properties: {
          fileName: { type: 'string', example: 'internship-letter.docx.pdf' },
          driveFileId: { type: 'string', example: '1A2B3C4D5E6F7G8H9I0J' },
          url: {
            type: 'string',
            example: 'https://drive.google.com/file/d/1A2B3C4D5E6F7G8H9I0J/view?usp=sharing',
          },
          industry: { type: 'string', example: 'dentistry' },
        },
        required: ['fileName', 'driveFileId', 'url'],
      },
    }),
    ApiCreatedResponse({
      description: 'Google Drive document registered.',
      type: UploadResponseDto,
    }),
    ApiResponse({ status: 400, description: 'Invalid file type or size.' }),
  );

export const ApiAllAdminDocuments = () =>
  applyDecorators(
    ApiOperation({ summary: 'Get all files for the current workspace' }),
    ApiOkResponse({
      description: 'List of files for the workspace.',
      schema: {
        type: 'array',
        items: { $ref: '#/components/schemas/DocumentDto' },
      },
    }),
  );

export const ApiDeleteDocument = () =>
  applyDecorators(
    ApiOperation({ summary: 'Delete a document by ID' }),
    ApiOkResponse({
      description: 'Document deleted.',
      schema: {
        type: 'object',
        properties: {
          message: { type: 'string', example: 'Document deleted.' },
        },
      },
    }),
    ApiResponse({ status: 404, description: 'Document not found.' }),
  );
