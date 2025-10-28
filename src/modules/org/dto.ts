import { IsOptional, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateOrganizationDto {
  @ApiProperty({
    example: 'Acme Corporation',
    description: 'Name of the organization',
  })
  @IsString()
  name!: string;

  @ApiProperty({
    example: 'Leading technology company',
    description: 'Optional description of the organization',
    required: false,
  })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiProperty({
    example: 'https://logo.acme.com/logo.png',
    description: 'Optional organization logo URL',
    required: false,
  })
  @IsString()
  @IsOptional()
  logoUrl?: string;
}
