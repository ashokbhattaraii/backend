import { IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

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
