import { ApiProperty } from '@nestjs/swagger';

export class OAuthInstallResponseDto {
  @ApiProperty({
    description: 'Slack OAuth installation URL',
    example:
      'https://slack.com/oauth/v2/authorize?client_id=...&scope=...&redirect_uri=...',
  })
  installUrl: string;
}
