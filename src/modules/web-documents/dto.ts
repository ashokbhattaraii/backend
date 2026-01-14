import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsUrl, IsUUID } from 'class-validator';
import { UUID } from 'node:crypto';

export class CreateWebDocumentDto {
  @ApiProperty({ example: 'Web URL' })
  @IsString()
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true, require_tld: false })
  url: string;

  @ApiProperty({ example: 'Document Content' })
  @IsString()
  content: string;
}

export class UpdateWebDocumentDto extends CreateWebDocumentDto {}

export class DeleteWebDocumentDto {
  @ApiProperty({ example: 'UUID of the document to delete' })
  @IsUUID()
  documentId: UUID;
}
