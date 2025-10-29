export interface EnhancedUser {
  id: string;
  email: string;
  effectiveOrgId?: string;
  isAllowlisted?: boolean;
  organizationRoles: Array<{
    orgId: string;
    role: string;
    organization: {
      id: string;
      name: string;
      slug: string;
    } | null;
  }>;
  workspaceRoles: Array<{
    workspaceId: string;
    orgId: string | null;
    role: string;
    workspace: {
      id: string;
      name: string;
      slug: string;
    };
  }>;
}

// Utility types for role checking
export interface UserOrgRole {
  orgId: string;
  role: string;
  organization: {
    id: string;
    name: string;
    slug: string;
  } | null;
}

export interface UserWorkspaceRole {
  workspaceId: string;
  orgId: string | null;
  role: string;
  workspace: {
    id: string;
    name: string;
    slug: string;
  };
}
