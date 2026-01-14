import { IsString, IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { UUID } from 'node:crypto';

export class EmbedPdfDto {
  @ApiProperty({
    example: 'doc_123',
    description: 'Document id in the database',
  })
  @IsString()
  documentId: string;
}

export class UnembedDocumentDto {
  @ApiProperty({
    example: 'doc_123',
    description: 'Document id to remove embeddings for',
  })
  @IsString()
  documentId: string;
}

export class UnembedWebDocsDto {
  @ApiProperty({
    example: '550e8400-e29b-41d4-a716-44665544xxxx',
    description: 'UUID of the document to unembed',
  })
  @IsUUID()
  documentId: UUID;
}

export class EmbedWebDocsDto {
  @ApiProperty({
    example: '550e8400-e29b-41d4-a716-44665544xxxx',
    description: 'UUID of the document to embed',
  })
  @IsUUID()
  documentId: UUID;
}
