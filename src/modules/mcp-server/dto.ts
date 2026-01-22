import { IsString, IsOptional, IsObject, IsUrl, IsBoolean } from 'class-validator';
import { ApiProperty, PartialType } from '@nestjs/swagger';
import { McpServerType } from '@prisma-client';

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

  @ApiProperty({ example: 'EXTERNAL', description: 'Type of MCP Server' })
  @IsString()
  @IsOptional()
  type: McpServerType;

  @ApiProperty({ example: true, required: false, description: 'Server active status' })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateMcpServerDto extends PartialType(CreateMcpServerDto) {}
