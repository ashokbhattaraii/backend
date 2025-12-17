import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ChannelResponseDto {
  @ApiProperty({
    description: 'Channel ID',
    example: 'C0A335M7MHU',
  })
  id: string;

  @ApiProperty({
    description: 'Channel name',
    example: 'general',
  })
  name: string;

  @ApiPropertyOptional({
    description: 'Whether the channel is private',
    example: false,
  })
  is_private?: boolean;

  @ApiPropertyOptional({
    description: 'Whether the channel is archived',
    example: false,
  })
  is_archived?: boolean;

  @ApiPropertyOptional({
    description: 'Whether the bot is a member of the channel',
    example: true,
  })
  is_member?: boolean;
}
