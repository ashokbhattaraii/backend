import { ApiProperty } from '@nestjs/swagger';
import { Settings } from '@prisma-client';
import { IsOptional, IsString, MaxLength } from 'class-validator';

// Exclude metadata fields from Settings that shouldn't be updated
type ExcludedFields = 'id' | 'createdAt' | 'updatedAt';
export type SettingName = Exclude<keyof Settings, ExcludedFields>;

// Get valid setting names as an array for validation (derived from Prisma Settings type)
export const VALID_SETTING_NAMES: SettingName[] = ['systemPrompt', 'workspacePrompt'];

export class SetSettingsDto {
  @ApiProperty({
    description: 'System prompt for the AI assistant',
    example: 'You are a helpful AI assistant that answers questions based on the provided context.',
    maxLength: 10000,
    required: false,
  })
  @IsOptional()
  @IsString()
  @MaxLength(10000, { message: 'System prompt cannot exceed 10000 characters' })
  systemPrompt?: string;

  @ApiProperty({
    description: 'Workspace prompt for the AI assistant',
    example: 'You are a helpful AI assistant that answers questions based on the provided context.',
    maxLength: 10000,
    required: false,
  })
  @IsOptional()
  @IsString()
  @MaxLength(10000, { message: 'Workspace prompt cannot exceed 10000 characters' })
  workspacePrompt?: string;
}

export interface GetSettingByNameResponse {
  name: string;
  value: string;
}

export type SettingsResponse = Settings;
