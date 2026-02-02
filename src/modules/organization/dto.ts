import { IsArray, IsOptional, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateOrganizationDto {
  @ApiProperty({
    example: 'Acme Corporation',
    description: 'Name of the organization',
  })
  @IsString()
  name!: string;

  @ApiProperty({
    example: 'Leading technology company',
    description: 'Optional description of the organization',
    required: false,
  })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiProperty({
    example: 'https://logo.acme.com/logo.png',
    description: 'Optional organization logo URL',
    required: false,
  })
  @IsString()
  @IsOptional()
  logoUrl?: string;

  @ApiProperty({
    example: 'Technology',
    description: 'Optional sector/industry of the organization',
    required: true,
  })
  @IsString()
  sector: string;
}

export class UpdateOrganizationDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  sector?: string;

  @IsOptional()
  @IsString()
  url?: string;
}

export class UserRedirectionResponseDto {
  @ApiProperty({
    example: 'dashboard',
    description: 'Where to redirect the user',
    enum: ['onboarding', 'admin', 'dashboard'],
  })
  redirectTo!: string;

  @ApiProperty({
    example: 'USER_WITH_ORG_ADMIN_ROLE',
    description: 'User state for frontend handling',
    enum: [
      'FIRST_TIME_USER',
      'USER_WITH_ORG_ADMIN_ROLE',
      'USER_WITH_ORG_MEMBER_ROLE',
      'USER_WITH_PENDING_INVITATIONS',
    ],
  })
  userState!: string;

  @ApiProperty({
    example: 'Welcome back! You have admin access.',
    description: 'Message to display to the user',
    required: false,
  })
  message?: string;

  @ApiProperty({
    description: 'User organization details',
    required: false,
  })
  organizationData?: {
    primary: {
      id: string;
      name: string;
      slug: string;
      role: string;
      isOwner: boolean;
      joinedAt: Date;
      workspacesCount: number;
      membersCount: number;
    };
    all: Array<{
      id: string;
      name: string;
      slug: string;
      role: string;
      isOwner: boolean;
      joinedAt: Date;
    }>;
  };

  @ApiProperty({
    description: 'User workspaces data',
    required: false,
  })
  workspacesData?: {
    accessible: Array<{
      id: string;
      name: string;
      slug: string;
      description?: string;
      role: string;
      organization: {
        id: string;
        name: string;
        slug: string;
      };
      joinedAt: Date;
      isActive: boolean;
    }>;
    totalCount: number;
  };

  @ApiProperty({
    description: 'Pending invitations for the user',
    required: false,
  })
  pendingInvitations?: Array<{
    id: string;
    email: string;
    role: string;
    expiresAt: Date;
    invitedBy: string;
    organization?: {
      id: string;
      name: string;
      slug: string;
    };
    workspace?: {
      id: string;
      name: string;
      slug: string;
    };
  }>;

  @ApiProperty({
    description: 'Next actions or onboarding steps',
    required: false,
  })
  nextActions?: Array<{
    action: string;
    title: string;
    description: string;
    priority: 'high' | 'medium' | 'low';
    url?: string;
  }>;
}
export class ClaimOrganizationDto {
  @ApiProperty({
    example: 'acme.com',
    description: 'Email domain to claim the organization',
  })
  @IsString()
  allowedDomains!: string;
}

export class GetOrganizationsByApiKeysDto {
  @ApiProperty({
    example: ['rk_abc123...', 'rk_def456...', 'rk_ghi789...'],
    description: 'Array of workspace API keys',
    type: [String],
    isArray: true,
  })
  @IsArray({ message: 'apiKeys must be an array' })
  @IsString({ each: true, message: 'Each API key must be a string' })
  apiKeys!: string[];
}
