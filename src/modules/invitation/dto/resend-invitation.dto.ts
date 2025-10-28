import { IsString, IsOptional, IsUUID, IsEmail } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class ResendInvitationDto {
  @ApiPropertyOptional({
    description:
      'Invitation ID to resend (alternative to email+orgId+workspaceId)',
    example: 'inv-123',
  })
  @IsOptional()
  @IsUUID()
  invitationId?: string;

  @ApiPropertyOptional({
    description:
      'Email address (used with orgId and workspaceId as alternative to invitationId)',
    example: 'user@example.com',
  })
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional({
    description:
      'Organization ID (used with email as alternative to invitationId)',
    example: 'org-123',
  })
  @IsOptional()
  @IsString()
  orgId?: string;

  @ApiPropertyOptional({
    description:
      'Workspace ID (optional, used with email+orgId as alternative to invitationId)',
    example: 'workspace-123',
  })
  @IsOptional()
  @IsString()
  workspaceId?: string;
}
