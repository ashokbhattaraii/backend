import { IsString, IsOptional } from 'class-validator';
import {  ApiPropertyOptional } from '@nestjs/swagger';

export class CreateApiKeyDto {

  @ApiPropertyOptional({
    description: 'Name of the API key',
    example: 'Acme API Key',
  })
  @IsOptional()
  @IsString()
  name?: string; 
}
