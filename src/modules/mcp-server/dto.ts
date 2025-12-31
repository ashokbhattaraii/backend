import { IsString, IsUrl, IsOptional } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateMcpServerDto {
  @ApiProperty({ example: 'Banking MCP' })
  @IsString()
  name: string;

  @ApiProperty({ example: 'http://localhost:8000/mcp' })
  @IsString()
  url: string;

  @ApiProperty({ example: 'banking', required: false })
  @IsOptional()
  @IsString()
  sectorName?: string;

  @ApiProperty({ required: false, example: 'mysecretpassword' })
  @IsOptional()
  @IsString()
  mcpAuthToken?: string;
}
