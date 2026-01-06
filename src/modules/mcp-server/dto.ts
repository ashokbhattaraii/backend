import { IsString, IsOptional, IsObject, IsUrl, IsBoolean } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateMcpServerDto {
  @ApiProperty({ example: 'Banking MCP' })
  @IsString()
  name: string;

  @ApiProperty({ example: 'http://localhost:8000/mcp' })
  @IsString()
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true, require_tld: false })
  url: string;

  @ApiProperty({ example: 'banking', required: false })
  @IsString()
  sectorName: string;

  @ApiProperty({
    required: false,
    example: '{"mcp-authentication": "mysecretpassword"}',
    description: 'Authentication headers or tokens required by MCP server',
  })
  @IsOptional()
  @IsObject()
  authentication?: Record<string, string>;
}

export class UpdateMcpServerDto {
  @ApiProperty({ example: 'Banking MCP', required: false })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiProperty({ example: 'http://localhost:8000/mcp', required: false })
  @IsOptional()
  @IsString()
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true, require_tld: false })
  url?: string;

  @ApiProperty({ example: 'banking', required: false })
  @IsOptional()
  @IsString()
  sectorName?: string;

  @ApiProperty({ example: true, required: false, description: 'Server active status' })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiProperty({
    required: false,
    example: '{"mcp-authentication": "mysecretpassword"}',
    description: 'Authentication headers or tokens required by MCP server',
  })
  @IsOptional()
  @IsObject()
  authentication?: Record<string, string>;
}

export class UpdateMcpToolDto {
  @ApiProperty({ example: true, description: 'Tool active status' })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiProperty({ example: 'Tool description', required: false })
  @IsOptional()
  @IsString()
  description?: string;
}
