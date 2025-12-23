export interface OrganizationMembership {
  id: string;
  name: string;
  slug: string;
  sector: string | null;
  url: string | null;
  role: string;
  joinedAt: Date;
}

export interface UserOrganizationStatus {
  hasOrganization: boolean;
  redirectTo: string;
  message?: string;
  organizations?: {
    owned: Array<{ id: string; name: string; slug: string }>;
    member: OrganizationMembership[];
  };
}

export interface OnboardingStep {
  action: string;
  title: string;
  description: string;
  priority: string;
}

export interface PendingInvitation {
  id: string;
  email: string;
  status: string;
  expiresAt: Date;
  workspace?: {
    name: string;
    slug: string;
  } | null;
  organization?: {
    name: string;
    slug: string;
  } | null;
}

export type pendingInvitationItems = {
  id: string;
  email: string;
  role: string;
  token: string;
  expiresAt: Date;
  invitedBy: string;
  organization: { id: string; name: string; slug: string } | null;
  workspace: { id: string; name: string; slug: string } | null;
};

export type primaryOrg = {
  id: string;
  name: string;
  slug: string;
  sector: string | null;
  url: string | null;
  role: string;
  isOwner: boolean;
  joinedAt: Date;
  workspacesCount: number;
  membersCount: number;
};
