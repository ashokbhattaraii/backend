import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsNumber, IsString } from 'class-validator';

export class UpdateWorkspaceSettingsDto {
  @ApiProperty({
    example: 'My Team Workspace',
    description: 'Name of the workspace',
  })
  @IsString()
  embeddingModel?: string;

  @ApiProperty({
    example: 'gpt-4',
    description: 'LLM model used for the workspace',
  })
  @IsString()
  llmModel?: string;

  @ApiProperty({
    example: 4000,
    description: 'Maximum tokens allowed per query',
  })
  @IsInt()
  maxTokensPerQuery?: number;

  @ApiProperty({
    example: '0.7',
    description: 'Temperature setting for the LLM responses',
  })
  @IsNumber({ maxDecimalPlaces: 2 })
  temperature?: number;
}
