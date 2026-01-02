import { IsString, IsUrl, IsOptional, IsJSON, IsObject } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateMcpServerDto {
  @ApiProperty({ example: 'Banking MCP' })
  @IsString()
  name: string;

  @ApiProperty({ example: 'http://localhost:8000/mcp' })
  @IsString()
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
