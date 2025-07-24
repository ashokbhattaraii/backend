import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const roles = this.reflector.get<string[]>('roles', context.getHandler());
    if (!roles) {
      return true;
    }
    interface RequestWithUser extends Request {
      user?: { roles: string[] };
    }
    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const user = request.user;
    const hasRole = (): boolean =>
      !!user &&
      Array.isArray(user.roles) &&
      user.roles.some((role) => roles.includes(role));

    return !!user && Array.isArray(user.roles) && hasRole();
  }
}
