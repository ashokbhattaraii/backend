import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class WorkspaceResponseDto {
  @ApiProperty({
    description: 'Slack team/workspace ID',
    example: 'T0A38TCNK5W',
  })
  teamId: string;

  @ApiPropertyOptional({
    description: 'Slack team/workspace name',
    example: 'My Workspace',
  })
  teamName?: string;

  @ApiPropertyOptional({
    description: 'Installation timestamp',
    example: '2025-12-15T15:20:43.038Z',
  })
  installedAt?: string;

  @ApiPropertyOptional({
    description:
      'Whether the Slack workspace is active (true) or inactive (false)',
    example: true,
  })
  status?: boolean;
}
