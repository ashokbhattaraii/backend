import { IsBoolean, IsOptional, IsString } from 'class-validator';
import { ApiProperty, PartialType } from '@nestjs/swagger';

export class CreateMcpToolDto {
  @ApiProperty({ example: 'tool-name', description: 'Tool name' })
  @IsString()
  name: string;

  @ApiProperty({ example: 'Tool description', required: false })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ example: true, required: false, description: 'Tool active status' })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateMcpToolDto extends PartialType(CreateMcpToolDto) {}
