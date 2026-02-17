import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsObject, IsOptional, IsString, IsArray, IsEnum, Min, Max } from 'class-validator';

export enum OnboardingStatus {
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  ABANDONED = 'ABANDONED',
}

export class SaveOnboardingProgressDto {
  @ApiProperty({
    description: 'Current step in the onboarding process (1-8)',
    example: 3,
    minimum: 1,
    maximum: 8,
  })
  @IsInt()
  @Min(1)
  @Max(8)
  currentStep!: number;

  @ApiProperty({
    description: 'Form data from all steps (JSON object)',
    example: {
      email: 'user@example.com',
      organizationFullName: 'Acme Corp',
      sector: 'Banking',
      botName: 'Acme Assistant',
    },
  })
  @IsObject()
  formData!: Record<string, unknown>;

  @ApiPropertyOptional({
    description: 'Organization ID if organization has been created',
    example: 'org-uuid-123',
  })
  @IsOptional()
  @IsString()
  organizationId?: string;

  @ApiPropertyOptional({
    description: 'Workspace ID if workspace has been created',
    example: 'workspace-uuid-456',
  })
  @IsOptional()
  @IsString()
  workspaceId?: string;

  @ApiPropertyOptional({
    description: 'Array of uploaded document IDs',
    example: ['doc-id-1', 'doc-id-2'],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  documentIds?: string[];

  @ApiPropertyOptional({
    description: 'Onboarding status',
    enum: OnboardingStatus,
    example: OnboardingStatus.IN_PROGRESS,
  })
  @IsOptional()
  @IsEnum(OnboardingStatus)
  status?: OnboardingStatus;
}

export class OnboardingProgressResponseDto {
  @ApiProperty({
    description: 'Progress ID',
    example: 'progress-uuid-789',
  })
  id!: string;

  @ApiProperty({
    description: 'User ID',
    example: 'user-uuid-123',
  })
  userId!: string;

  @ApiProperty({
    description: 'Current step',
    example: 3,
  })
  currentStep!: number;

  @ApiProperty({
    description: 'Form data',
  })
  formData!: Record<string, unknown>;

  @ApiPropertyOptional({
    description: 'Organization ID',
  })
  organizationId?: string | null;

  @ApiPropertyOptional({
    description: 'Workspace ID',
  })
  workspaceId?: string | null;

  @ApiProperty({
    description: 'Document IDs',
    type: [String],
  })
  documentIds!: string[];

  @ApiProperty({
    description: 'Onboarding status',
    enum: OnboardingStatus,
  })
  status!: OnboardingStatus;

  @ApiProperty({
    description: 'Created at timestamp',
  })
  createdAt!: Date;

  @ApiProperty({
    description: 'Updated at timestamp',
  })
  updatedAt!: Date;
}

export class ClearOnboardingProgressResponseDto {
  @ApiProperty({
    description: 'Success message',
    example: 'Onboarding progress cleared successfully',
  })
  message!: string;
}
