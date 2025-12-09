import { IsEmail, IsString, IsEnum, IsOptional } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { UserRole } from '../../../../prisma/generated/prisma/client';

export class CreateInvitationDto {
  @ApiProperty({
    description: 'Email address of the user to invite',
    example: 'user@example.com',
  })
  @IsEmail()
  email: string;

  @ApiProperty({
    description: 'Role to assign to the invited user',
    enum: UserRole,
    example: 'ORG_MEMBER',
  })
  @IsEnum(UserRole)
  role: UserRole;

  @ApiProperty({
    description: 'Organization ID to invite user to',
    example: 'org-123',
  })
  @IsString()
  orgId: string;

  @ApiProperty({
    description: 'Optional workspace ID to invite user to',
    example: 'workspace-123',
    required: false,
  })
  @IsOptional()
  @IsString()
  workspaceId?: string;

  @ApiProperty({
    description: 'Optional message to include in the invitation email',
    example: 'Welcome to our organization!',
    required: false,
  })
  @IsOptional()
  @IsString()
  message?: string;
}
