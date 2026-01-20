import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsObject, IsOptional, IsUUID } from 'class-validator';

export class CreateWorkspaceMcpServerDto {
  @ApiProperty({ example: 'UUID of the MCP Server' })
  @IsUUID()
  mcpServerId: string;

  @ApiProperty({
    required: false,
    example: '{"mcp-authentication": "mysecretpassword"}',
    description: 'Authentication headers or tokens required by MCP server',
  })
  @IsOptional()
  @IsObject()
  authentication?: Record<string, string>;
}

export class UpdateWorkspaceMcpServerDto {
  @ApiProperty({
    required: false,
    example: '{"mcp-authentication": "mysecretpassword"}',
    description: 'Authentication headers or tokens required by MCP server',
  })
  @IsObject()
  authentication: Record<string, string>;
}

export class ToggleWorkspaceMcpServerDto {
  @ApiProperty({ example: true, description: 'Set to true to enable, false to disable' })
  @IsBoolean()
  isActive: boolean;
}
