import { Injectable, NestMiddleware, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '@prisma/prisma.service';
import { EnhancedUser } from '@common/types/user.types';

import { FastifyRequest, FastifyReply } from 'fastify';

interface CustomUserRequest extends FastifyRequest {
  user?: EnhancedUser;
  workspace?: {
    id: string;
  };
}
@Injectable()
export class UserMiddleware implements NestMiddleware {
  constructor(
    private jwtService: JwtService,
    private prisma: PrismaService,
  ) {}

  async use(req: CustomUserRequest, res: FastifyReply, next: () => void) {
    // Skip user check for auth and docs routes
    const SKIP_PATHS = [
      '/api/docs',
      '/api/v1/rag/query-api',
      '/api/v1/rag/health',
      '/api/v1/rag/industry',
      '/assets',
      '/api/v1/widgets/slack/oauth/callback',
      '/api/v1/widgets/slack/events',
      '/api/v1/organizations/by-api-keys',
    ];

    const url = req.url || req.raw?.url || '';

    if (SKIP_PATHS.some((path) => url.startsWith(path))) {
      return next();
    }
    const apiKey = req.headers['x-api-key'] as string;

    if (apiKey) {
      const apiKeyRow = await this.prisma.workspaceApiKey.findFirst({
        where: {
          keyHash: apiKey,
          isActive: true,
          OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
        },
        select: {
          workspaceId: true,
          workspace: true,
        },
      });

      if (!apiKeyRow) {
        throw new UnauthorizedException('Invalid or expired API key');
      }
      const users = await this.prisma.$queryRaw<
        { id: string; email: string }[]
      >`SELECT id, email FROM auth.users WHERE id = ${apiKeyRow.workspace.ownerId} LIMIT 1`;
      const user = users[0];
      // ✅ Workspace resolved
      req.workspace = { id: apiKeyRow.workspaceId };
      const organizationRoles = await this.prisma.userOrganizationRole.findMany({
        where: {
          userId: apiKeyRow.workspace.ownerId,
          isActive: true,
        },
        select: {
          orgId: true,
          role: true,
          organization: {
            select: {
              id: true,
              name: true,
              slug: true,
            },
          },
        },
      });
      // Get user's workspace roles
      const workspaceRoles = await this.prisma.userWorkspaceRole.findMany({
        where: {
          userId: apiKeyRow.workspace.ownerId,
          isActive: true,
        },
        select: {
          workspaceId: true,
          orgId: true,
          role: true,
          workspace: {
            select: {
              id: true,
              name: true,
              slug: true,
            },
          },
        },
      });

      req.user = {
        id: apiKeyRow.workspace.ownerId,
        email: user.email,
        organizationRoles: organizationRoles.map((orgRole) => ({
          orgId: orgRole.orgId,
          role: orgRole.role,
          organization: orgRole.organization,
        })),
        workspaceRoles: workspaceRoles.map((wsRole) => ({
          workspaceId: wsRole.workspaceId,
          orgId: wsRole.orgId,
          role: wsRole.role,
          workspace: wsRole.workspace,
        })),
      } as EnhancedUser;

      return next();
    }
    const token = req.headers['access_token'] as string;
    const workspaceSlug = req.headers['x-tenant-id'] as string; // Now expecting workspace slug instead of ID

    if (!token) {
      throw new UnauthorizedException('Missing access_token header');
    }
    try {
      const baseToken = token.replace('base64-', '');
      const tokenData = Buffer.from(baseToken, 'base64').toString('utf-8');
      const { access_token } = JSON.parse(tokenData) as {
        access_token: string;
      };
      const payload = this.jwtService.verify<{ sub: string; email: string }>(access_token, {
        secret: process.env.JWT_SECRET,
      });
      // Query Supabase auth.users table using Prisma raw query
      const users = await this.prisma.$queryRaw<
        { id: string; email: string }[]
      >`SELECT id, email FROM auth.users WHERE email = ${payload.email} LIMIT 1`;
      const user = users[0];

      if (!user) throw new UnauthorizedException('User not found in Supabase');
      // Get user's organization roles
      const organizationRoles = await this.prisma.userOrganizationRole.findMany({
        where: {
          userId: user.id,
          isActive: true,
        },
        select: {
          orgId: true,
          role: true,
          organization: {
            select: {
              id: true,
              name: true,
              slug: true,
            },
          },
        },
      });
      // Get user's workspace roles
      const workspaceRoles = await this.prisma.userWorkspaceRole.findMany({
        where: {
          userId: user.id,
          isActive: true,
        },
        select: {
          workspaceId: true,
          orgId: true,
          role: true,
          workspace: {
            select: {
              id: true,
              name: true,
              slug: true,
            },
          },
        },
      });

      req.user = {
        id: user.id,
        email: user.email,
        organizationRoles: organizationRoles.map((orgRole) => ({
          orgId: orgRole.orgId,
          role: orgRole.role,
          organization: orgRole.organization,
        })),
        workspaceRoles: workspaceRoles.map((wsRole) => ({
          workspaceId: wsRole.workspaceId,
          orgId: wsRole.orgId,
          role: wsRole.role,
          workspace: wsRole.workspace,
        })),
      } as EnhancedUser;

      if (workspaceSlug) {
        const isUserAssocWorkspace = workspaceRoles.some(
          (ws) => ws.workspace.slug === workspaceSlug,
        );

        if (!isUserAssocWorkspace) {
          console.error('User workspace authorization failed:', {
            userId: user.id,
            requestedSlug: workspaceSlug,
            userWorkspaceSlugs: workspaceRoles.map((ws) => ws.workspace.slug),
            userWorkspaceIds: workspaceRoles.map((ws) => ws.workspaceId),
          });
          throw new UnauthorizedException("User doesn't belong to the requested workspace");
        }

        // Find the workspace ID from the slug for req.workspace
        const userWorkspace = workspaceRoles.find((ws) => ws.workspace.slug === workspaceSlug);
        if (userWorkspace) {
          req.workspace = { id: userWorkspace.workspaceId };
        }
      }
      next();
    } catch (e: unknown) {
      let errMsg = 'Invalid access token';
      if (typeof e === 'string') {
        errMsg = e;
      } else if (e && typeof e === 'object') {
        const maybeResponse = (e as { response?: unknown }).response;
        if (maybeResponse && typeof maybeResponse === 'object') {
          const maybeMessage = (maybeResponse as { message?: unknown }).message;
          if (typeof maybeMessage === 'string' && maybeMessage.length > 0) {
            errMsg = maybeMessage;
          }
        } else {
          const maybeMessage = (e as { message?: unknown }).message;
          if (typeof maybeMessage === 'string' && maybeMessage.length > 0) {
            errMsg = maybeMessage;
          }
        }
      }
      throw new UnauthorizedException(errMsg);
    }
  }
}
