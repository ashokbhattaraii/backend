import { SetMetadata } from '@nestjs/common';
import { ContextualRoleRequirement } from '@common/guards/contextual-roles.guard';

export const Roles = (...roles: string[]) => SetMetadata('roles', roles);

export const ContextualRoles = (requirement: ContextualRoleRequirement) =>
  SetMetadata('contextualRoles', requirement);
