import {
  IsOptional,
  IsString,
  IsEmail,
  IsNotEmpty,
  IsInt,
  IsNumber,
  IsIn,
  ValidateIf,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import {
  OPENAI_CHAT_MODELS,
  OPENAI_EMBEDDING_MODELS,
  PROVIDERS,
} from 'src/common/constants/models';

/**
 * PRD Section 3.3: Create workspace DTO
 * Used by ORG_ADMIN to create workspaces under their organization
 */
export class CreateWorkspaceDto {
  @ApiProperty({
    example: 'My Team Workspace',
    description: 'Name of the workspace',
  })
  @IsString()
  name!: string;

  @ApiProperty({
    example: 'A workspace for our team collaboration',
    description: 'Optional description of the workspace',
    required: false,
  })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiProperty({
    example: 'Banking',
    description: 'Sector or industry category for the workspace',
  })
  @IsString()
  @IsOptional()
  sector?: string;
}

/**
 * PRD Section 3.3: Update workspace DTO
 * Used by ORG_ADMIN to update workspaces under their organization
 */
export class UpdateWorkspaceDto {
  @ApiProperty({
    example: 'My Team Workspace',
    description: 'The display name of the workspace.',
    required: false,
  })
  @IsString()
  @IsOptional()
  name?: string;

  @ApiProperty({
    example: 'A workspace for our team collaboration.',
    description: 'An optional longer description explaining the workspace purpose.',
    required: false,
  })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiProperty({
    example: 'Banking',
    description: 'The sector or industry category for the workspace (optional).',
    required: false,
  })
  @IsString()
  @IsOptional()
  sector?: string;

  @ApiProperty({
    example: 'Rumsan AI',
    description: 'Custom bot name that will be used across the workspace.',
    required: false,
  })
  @IsString()
  @IsOptional()
  botName?: string;

  @IsString()
  @IsOptional()
  url?: string;
}

/**
 * PRD Section 3.4: Add user DTO for workspace invitations
 * Used by WORKSPACE_ADMIN to invite users by email
 */
export class AddUserDto {
  @ApiProperty({
    example: 'user@example.com',
    description: 'Email of the user to invite to the workspace',
  })
  @IsString()
  email!: string;

  @ApiProperty({
    example: 'member',
    enum: ['admin', 'member', 'viewer'],
    description: 'Role to assign to the invited user',
  })
  @IsString()
  role!: 'admin' | 'member' | 'viewer';
}

/**
 * PRD Section 3.4: Remove user DTO for workspace management
 * Used by WORKSPACE_ADMIN to remove users from workspace
 */
export class RemoveUserDto {
  @ApiProperty({
    description: 'Email of the user to remove from workspace',
    example: 'user@example.com',
  })
  @IsEmail({}, { message: 'Please provide a valid email address' })
  @IsNotEmpty({ message: 'Email is required' })
  email: string;
}
export class UpdateWorkspaceSettingsDto {
  @ApiProperty({ example: 'openai' })
  @IsString()
  @IsIn(Object.values(PROVIDERS))
  provider: string;

  @ApiProperty({
    example: 'nomic-embed-text:latest',
    description: 'Embedding model used for the workspace',
  })
  @IsString()
  @IsNotEmpty()
  @ValidateIf((o: UpdateWorkspaceSettingsDto) => o.provider === PROVIDERS.OPENAI)
  @IsIn(OPENAI_EMBEDDING_MODELS, {
    message: 'This model is not supported. Please select a valid embedding model.',
  })
  embeddingModel: string;

  @ApiProperty({
    example: 'llama3.1:latest',
    description: 'LLM model used for the workspace',
  })
  @IsString()
  @IsNotEmpty()
  @ValidateIf((o: UpdateWorkspaceSettingsDto) => o.provider === PROVIDERS.OPENAI)
  @IsIn(OPENAI_CHAT_MODELS, {
    message: 'This chat model is not supported. Please select a valid chat model.',
  })
  llmModel: string;

  @ApiProperty({
    example: 4000,
    description: 'Maximum tokens allowed per query',
  })
  @IsOptional()
  @IsInt()
  maxTokensPerQuery?: number;

  @ApiProperty({
    example: '0.7',
    description: 'Temperature setting for the LLM responses',
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  temperature?: number;

  @ApiProperty({
    example: 'my-secret-api-key',
    description: 'API Key for the selected provider',
  })
  @ValidateIf((o: UpdateWorkspaceSettingsDto) => o.provider === PROVIDERS.OPENAI)
  @IsString()
  apiKey?: string;
}

export class SetSystemPromptDto {
  @ApiProperty({
    example: 'You are a helpful AI assistant',
    description: 'System Prompt',
  })
  @IsString()
  systemPrompt!: string;
}
