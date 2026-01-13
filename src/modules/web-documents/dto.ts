import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsUrl } from 'class-validator';

export class WebDocumentDto {
  @ApiProperty({ example: 'Web URL' })
  @IsString()
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true, require_tld: false })
  url: string;

  @ApiProperty({ example: 'Document Content' })
  @IsString()
  content: string;
}
