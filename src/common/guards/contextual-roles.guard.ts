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
      workspace?: { id: string };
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
    orgId || request.params?.orgId || request.params?.organizationId
    || user.organizationRoles.find(r => r.role === 'ORG_ADMIN')?.orgId;

    const contextWorkspaceId = workspaceId || request.params?.workspaceId || request.workspace?.id;

    console.log({
      user: { id: user.id, email: user.email },
      requiredRoles,
      contextOrgId,
      contextWorkspaceId,
    });

    const hasContextualRole = (): boolean => {

    // Organization check
        if (contextOrgId) {
      const orgRoleObj = user.organizationRoles.find(
        (r) => r.orgId === contextOrgId,
      );
      const orgRole = orgRoleObj?.role;

      if (orgRole === 'ORG_ADMIN') {
        return true;
      }
    }

      // Workspace check
      if (contextWorkspaceId) {
        const wsRoleObj = user.workspaceRoles.find(
          (r) => r.workspaceId === contextWorkspaceId,
        );
        const wsRole = wsRoleObj?.role;

        if (wsRole === 'WORKSPACE_ADMIN') {
          return true;
        }

        if (requiredRoles.includes(wsRole ?? '')) {
          return true;
        }

        // Workspace exists but user doesn't match → deny
        return false;
      }

      //  No org/workspace context → deny
      return false;
    };

    return hasContextualRole();
  }
}
