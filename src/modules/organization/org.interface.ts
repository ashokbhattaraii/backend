type UserRole =
  | 'ORG_ADMIN'
  | 'ORG_MEMBER'
  | 'WORKSPACE_ADMIN'
  | 'WORKSPACE_MEMBER'
  | 'WORKSPACE_VIEWER';
export interface Organization {
  name: string;
  id: string;
  slug: string;
  sector: string | null;
  url: string | null;
  ownerId: string | null;
  isVerified: boolean;
  createdAt: Date;
  updatedAt: Date;
}
export interface Workspace {
  id: string;
  name: string;
  slug: string;
  sector: string | null;
  url: string | null;
  description: string | null;
  role: UserRole;
  organization: {
    id: string;
    name: string;
    slug: string;
  } | null;
  joinedAt: Date;
  isActive: boolean;
}

export type OrganizationMembership = Pick<
  Organization,
  'id' | 'name' | 'slug' | 'sector' | 'url'
> & {
  role: string;
  joinedAt: Date;
};

export type OrganizationMinimal = Pick<Organization, 'id' | 'name' | 'slug'>;

export interface UserOrganizationStatus {
  hasOrganization: boolean;
  redirectTo: string;
  message?: string;
  organizations?: {
    owned: OrganizationMinimal[];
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
  invitedBy: { id: string; full_name: string; email: string };
  organization: { id: string; name: string; slug: string } | null;
  workspace: { id: string; name: string; slug: string } | null;
};

export type primaryOrg = Pick<Organization, 'id' | 'name' | 'slug' | 'sector' | 'url'> & {
  role: string;
  isOwner: boolean;
  joinedAt: Date;
  workspacesCount: number;
  membersCount: number;
};

export type OwnedOrganization = Pick<Organization, 'id' | 'name' | 'slug' | 'createdAt'> & {
  role: string;
};

export type MemberOrganization = Partial<Organization> & {
  role: string;
  joinedAt: Date;
};

type UserRedirectionBase = {
  redirectTo: 'onboarding' | 'dashboard' | 'admin';
  userState:
    | 'FIRST_TIME_USER'
    | 'USER_WITH_PENDING_INVITATIONS'
    | 'USER_WITH_ORG_ADMIN_ROLE'
    | 'USER_WITH_ORG_MEMBER_ROLE';
  message: string;
};

type FirstTimeUserRedirection = UserRedirectionBase & {
  userState: 'FIRST_TIME_USER';
  redirectTo: 'onboarding';
};

type PendingInvitationUserRedirection = UserRedirectionBase & {
  userState: 'USER_WITH_PENDING_INVITATIONS';
  redirectTo: 'dashboard';
  pendingInvitations: pendingInvitationItems[];
};

type OrgAdminUserRedirection = UserRedirectionBase & {
  userState: 'USER_WITH_ORG_ADMIN_ROLE';
  redirectTo: 'admin';
  organizations: {
    primary: primaryOrg | null;
    all: Partial<Organization>[] | null;
  };
  workspaces: {
    accessible: Array<Workspace>;

    totalCount: number;
  };
  pendingInvitations: pendingInvitationItems[];
};

type OrgMemberUserRedirection = UserRedirectionBase & {
  userState: 'USER_WITH_ORG_MEMBER_ROLE';
  redirectTo: 'dashboard';
  organizations: {
    primary: primaryOrg | null;
    all: Partial<Organization>[] | null;
  };
  workspaces: {
    accessible: Array<Workspace>;
    totalCount: number;
  };
  pendingInvitations: pendingInvitationItems[];
};

export type UserRedirectionResult =
  | FirstTimeUserRedirection
  | PendingInvitationUserRedirection
  | OrgAdminUserRedirection
  | OrgMemberUserRedirection;
