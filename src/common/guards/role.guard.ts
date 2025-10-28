import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { EnhancedUser } from '../types/user.types';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.get<string[]>(
      'roles',
      context.getHandler(),
    );
    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    interface RequestWithUser extends Request {
      user?: EnhancedUser;
    }
    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const user = request.user;

    if (!user) {
      return false;
    }

    console.log({ user, requiredRoles });

    const hasRole = (): boolean => {
      // Get all user roles from both organization and workspace roles
      const userRoles: string[] = [
        ...user.organizationRoles.map((orgRole) => orgRole.role),
        ...user.workspaceRoles.map((wsRole) => wsRole.role),
      ];

      // Remove duplicates
      const uniqueUserRoles = [...new Set(userRoles)];

      // Check if user has any of the required roles
      return uniqueUserRoles.some((userRole) =>
        requiredRoles.includes(userRole),
      );
    };

    return hasRole();
  }
}
