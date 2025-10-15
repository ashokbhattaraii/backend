import {isString, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateOrgDto {
  @ApiProperty({
    example: 'Acme Corp',
    description: 'Name of the organization',
  })
  @IsString()
  name!: string;

}