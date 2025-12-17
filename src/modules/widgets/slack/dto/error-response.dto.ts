import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ErrorResponseDto {
  @ApiProperty({
    description: 'Error message',
    example: 'Failed to fetch workspaces',
  })
  error: string;

  @ApiPropertyOptional({
    description: 'Additional error details or message',
    example: 'Workspace not found',
  })
  message?: string;

  @ApiPropertyOptional({
    description: 'Error details (for OAuth errors)',
    example: 'access_denied',
  })
  details?: string;
}
