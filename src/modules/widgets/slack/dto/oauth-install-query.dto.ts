import { IsOptional, IsUUID, IsString } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class OAuthInstallQueryDto {
  @ApiPropertyOptional({
    description: 'Workspace ID to associate with this Slack installation',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @IsOptional()
  @IsUUID()
  workspaceId?: string;
}
