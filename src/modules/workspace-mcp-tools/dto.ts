import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';

export class ToggleWorkspaceMcpToolDto {
  @ApiProperty({ example: true, description: 'Set to true to enable, false to disable' })
  @IsBoolean()
  enabled: boolean;
}
