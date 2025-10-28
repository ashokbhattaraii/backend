import { IsOptional, IsString, IsEmail, IsNotEmpty } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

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
