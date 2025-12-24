import { InvitationStatus, UserRole } from '@prisma-client';

export type OrganizationMinimal = {
  id: string;
  name: string;
  slug: string;
};

export type WorkspaceMinimal = {
  id: string;
  name: string;
  slug: string;
};

export type OrganizationBasic = {
  name: string;
  slug: string;
};

export type WorkspaceBasic = {
  name: string;
  slug: string;
};

export interface Invitation {
  id: string;
  email: string;
  token: string;
  orgId: string | null;
  workspaceId: string | null;
  role: UserRole;
  invitedBy: string;
  status: InvitationStatus;
  message: string | null;
  expiresAt: Date;
  acceptedAt: Date | null;
  createdAt: Date;
}

export interface InvitationWithRelations extends Invitation {
  organization: OrganizationBasic | null;
  workspace: WorkspaceBasic | null;
}

export type CreateInvitationResponse = {
  id: string;
  email: string;
  role: UserRole;
  organization: OrganizationBasic | null;
  workspace: WorkspaceBasic | null;
  expiresAt: Date;
  status: InvitationStatus;
};

export type ListInvitationItem = {
  id: string;
  email: string;
  role: UserRole;
  workspace: WorkspaceBasic | null;
  createdAt: Date;
  expiresAt: Date;
};

export type AcceptInvitationResponse = {
  message: string;
  organization: {
    id: string;
    name: string;
    slug: string;
    sector: string | null;
    url: string | null;
    ownerId: string | null;
    isVerified: boolean;
    createdAt: Date;
    updatedAt: Date;
  } | null;
  workspace: {
    id: string;
    name: string;
    slug: string;
    sector: string | null;
    url: string | null;
    description: string | null;
    orgId: string;
    createdAt: Date;
    updatedAt: Date;
  } | null;
  role: UserRole;
  membership: {
    id: string;
    userId: string;
    orgId: string;
    role: UserRole;
    joinedAt: Date;
    isActive: boolean;
  } | null;
};

export type CheckPendingInvitationItem = {
  token: string;
  organization: OrganizationBasic | null;
  workspace: WorkspaceBasic | null;
  role: UserRole;
  message: string | null;
  expiresAt: Date;
};

export type ResendInvitationResponse = {
  message: string;
  expiresAt: Date;
  emailSent: boolean;
};

export type RevokeInvitationResponse = {
  message: string;
};

export type PaginationInfo = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
};

export type ListInvitationDataItem = {
  id: string;
  email: string;
  role: UserRole;
  status: InvitationStatus;
  message: string | null;
  organization: OrganizationMinimal | null;
  workspace: WorkspaceMinimal | null;
  createdAt: Date;
  expiresAt: Date;
  acceptedAt: Date | null;
};

export type ListInvitationsResponse = {
  data: ListInvitationDataItem[];
  pagination: PaginationInfo;
};
