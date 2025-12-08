import { EnhancedUser } from '@common/types/user.types';

/**
 * Utility functions for checking user roles and permissions
 */
export class UserRoleHelper {
  /**
   * Check if user has a specific role in any organization
   */
  static hasOrgRole(user: EnhancedUser, role: string): boolean {
    return user.organizationRoles.some((orgRole) => orgRole.role === role);
  }

  /**
   * Check if user has a specific role in a particular organization
   */
  static hasOrgRoleInOrg(
    user: EnhancedUser,
    orgId: string,
    role: string,
  ): boolean {
    return user.organizationRoles.some(
      (orgRole) => orgRole.orgId === orgId && orgRole.role === role,
    );
  }

  /**
   * Check if user has any role in a particular organization
   */
  static hasAnyRoleInOrg(user: EnhancedUser, orgId: string): boolean {
    return user.organizationRoles.some((orgRole) => orgRole.orgId === orgId);
  }

  /**
   * Check if user has a specific role in any workspace
   */
  static hasWorkspaceRole(user: EnhancedUser, role: string): boolean {
    return user.workspaceRoles.some((wsRole) => wsRole.role === role);
  }

  /**
   * Check if user has a specific role in a particular workspace
   */
  static hasWorkspaceRoleInWorkspace(
    user: EnhancedUser,
    workspaceId: string,
    role: string,
  ): boolean {
    return user.workspaceRoles.some(
      (wsRole) => wsRole.workspaceId === workspaceId && wsRole.role === role,
    );
  }

  /**
   * Check if user has any role in a particular workspace
   */
  static hasAnyRoleInWorkspace(
    user: EnhancedUser,
    workspaceId: string,
  ): boolean {
    return user.workspaceRoles.some(
      (wsRole) => wsRole.workspaceId === workspaceId,
    );
  }

  /**
   * Check if user is an admin (ORG_ADMIN or WORKSPACE_ADMIN) in any context
   */
  static isAdmin(user: EnhancedUser): boolean {
    return (
      user.organizationRoles.some((orgRole) => orgRole.role === 'ORG_ADMIN') ||
      user.workspaceRoles.some((wsRole) => wsRole.role === 'WORKSPACE_ADMIN')
    );
  }

  /**
   * Get all organization IDs where user has any role
   */
  static getUserOrganizations(user: EnhancedUser): string[] {
    return user.organizationRoles.map((orgRole) => orgRole.orgId);
  }

  /**
   * Get all workspace IDs where user has any role
   */
  static getUserWorkspaces(user: EnhancedUser): string[] {
    return user.workspaceRoles.map((wsRole) => wsRole.workspaceId);
  }

  /**
   * Get user's role in specific organization
   */
  static getUserRoleInOrg(user: EnhancedUser, orgId: string): string | null {
    const orgRole = user.organizationRoles.find(
      (orgRole) => orgRole.orgId === orgId,
    );
    return orgRole ? orgRole.role : null;
  }

  /**
   * Get user's role in specific workspace
   */
  static getUserRoleInWorkspace(
    user: EnhancedUser,
    workspaceId: string,
  ): string | null {
    const wsRole = user.workspaceRoles.find(
      (wsRole) => wsRole.workspaceId === workspaceId,
    );
    return wsRole ? wsRole.role : null;
  }
}
