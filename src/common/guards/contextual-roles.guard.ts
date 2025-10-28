import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { EnhancedUser } from '../types/user.types';

export interface ContextualRoleRequirement {
  roles: string[];
  orgId?: string; // If specified, check roles only within this organization
  workspaceId?: string; // If specified, check roles only within this workspace
}

@Injectable()
export class ContextualRolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const roleRequirement = this.reflector.get<ContextualRoleRequirement>(
      'contextualRoles',
      context.getHandler(),
    );

    if (!roleRequirement || !roleRequirement.roles?.length) {
      return true;
    }

    interface RequestWithUser extends Request {
      user?: EnhancedUser;
      params?: { [key: string]: string };
    }

    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const user = request.user;

    if (!user) {
      return false;
    }

    const { roles: requiredRoles, orgId, workspaceId } = roleRequirement;

    // If orgId or workspaceId is specified in requirement, use that
    // Otherwise, try to extract from request params
    const contextOrgId =
      orgId || request.params?.orgId || request.params?.organizationId;
    const contextWorkspaceId = workspaceId || request.params?.workspaceId;

    console.log({
      user: { id: user.id, email: user.email },
      requiredRoles,
      contextOrgId,
      contextWorkspaceId,
    });

    const hasContextualRole = (): boolean => {
      let userRoles: string[] = [];

      if (contextOrgId) {
        // Check roles within specific organization
        const orgRoles = user.organizationRoles
          .filter((orgRole) => orgRole.orgId === contextOrgId)
          .map((orgRole) => orgRole.role);
        userRoles.push(...orgRoles);
      }

      if (contextWorkspaceId) {
        // Check roles within specific workspace
        const wsRoles = user.workspaceRoles
          .filter((wsRole) => wsRole.workspaceId === contextWorkspaceId)
          .map((wsRole) => wsRole.role);
        userRoles.push(...wsRoles);
      }

      if (!contextOrgId && !contextWorkspaceId) {
        // No specific context, check all roles
        userRoles = [
          ...user.organizationRoles.map((orgRole) => orgRole.role),
          ...user.workspaceRoles.map((wsRole) => wsRole.role),
        ];
      }

      // Remove duplicates
      const uniqueUserRoles = [...new Set(userRoles)];

      // Check if user has any of the required roles
      return uniqueUserRoles.some((userRole) =>
        requiredRoles.includes(userRole),
      );
    };

    return hasContextualRole();
  }
}
