import { IsOptional, IsUUID, IsString } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class GetWorkspaceQueryDto {
  @ApiPropertyOptional({
    description: 'Internal workspace ID (UUID)',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @IsOptional()
  @IsUUID()
  workspaceId?: string;

  @ApiPropertyOptional({
    description: 'Workspace slug',
    example: 'my-workspace',
  })
  @IsOptional()
  @IsString()
  slug?: string;
}
