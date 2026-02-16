import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class OAuthCallbackQueryDto {
  @ApiPropertyOptional({
    description: 'OAuth authorization code from Slack',
    example: '1234567890.1234567890.abcdefghijklmnopqrstuvwx',
  })
  @IsOptional()
  @IsString()
  code?: string;

  @ApiPropertyOptional({
    description: 'State parameter passed during OAuth initiation (contains workspaceId)',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @IsOptional()
  @IsString()
  state?: string;

  @ApiPropertyOptional({
    description: 'Error code if OAuth authorization was denied',
    example: 'access_denied',
  })
  @IsOptional()
  @IsString()
  error?: string;

  @ApiPropertyOptional({
    description: 'Error description from Slack when authorization is denied',
    example: 'The user has denied access to the scopes requested by the client application.',
  })
  @IsOptional()
  @IsString()
  error_description?: string;
}
