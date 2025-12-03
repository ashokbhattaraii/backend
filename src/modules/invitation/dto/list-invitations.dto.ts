import {
  IsOptional,
  IsString,
  IsEnum,
  IsEmail,
  IsInt,
  Min,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { InvitationStatus } from '../../../../prisma/generated/prisma/client';
import { Type } from 'class-transformer';

export class ListInvitationsDto {
  @ApiPropertyOptional({
    description: 'Organization ID to filter invitations',
    example: 'org-123',
  })
  @IsOptional()
  @IsString()
  orgId?: string;

  @ApiPropertyOptional({
    description: 'Workspace ID to filter invitations',
    example: 'workspace-123',
  })
  @IsOptional()
  @IsString()
  workspaceId?: string;

  @ApiPropertyOptional({
    description: 'Status to filter invitations',
    enum: InvitationStatus,
    example: 'PENDING',
  })
  @IsOptional()
  @IsEnum(InvitationStatus)
  status?: InvitationStatus;

  @ApiPropertyOptional({
    description: 'Email to filter invitations',
    example: 'user@example.com',
  })
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional({
    description: 'Page number for pagination',
    example: 1,
    minimum: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({
    description: 'Number of items per page',
    example: 10,
    minimum: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  limit?: number = 10;
}
