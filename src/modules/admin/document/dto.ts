import { IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UploadFileDto {
  @ApiProperty({
    type: 'string',
    format: 'binary',
    description: 'PDF file (max 10MB)',
  })
  file: string;

  @ApiProperty({
    example: 'banking',
    description: 'Industry used for categorizing the document',
    // required: false,
  })
  @IsString()
  industry: string;
}
