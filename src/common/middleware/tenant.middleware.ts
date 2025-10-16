import {
  BadRequestException,
  Injectable,
  NestMiddleware,
  UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class TenantMiddleware implements NestMiddleware {
  constructor(private prisma: PrismaService) {}

  async use(req: any, res: any, next: () => void) {
    // Skip tenant check for auth routes, docs, admin and org creation
    const url =req.url || '';
    const orgIdRouteRegex = /^\/api\/v1\/organizations\/[^\/]+(\/workspaces)?\/?$/;

    if (
      url.startsWith('/api/v1/auth') ||
      url.startsWith('/api/docs') ||
      url.startsWith('/api/v1/admin') ||
      url.startsWith('/api/v1/workspaces/my-workspaces') ||
      orgIdRouteRegex.test(url) ||
      (url === '/api/v1/workspaces' && req.method === 'POST') ||
      url.startsWith('/api/v1/rag/health')
    ) {
      next();
      return;
    }

    const tenantId = req.headers['x-tenant-id'] as string | undefined;
    if (!tenantId) {
      throw new UnauthorizedException('Missing x-tenant-id header');
    }

    const workspace = await this.prisma.workspace.findUnique({
      where: { slug: tenantId },
    });
    if (!workspace) {
      throw new UnauthorizedException('Workspace not found');
    }
    req.workspace = workspace;

       // Fetch the organization ID for this workspace
    const orgId = workspace.orgId;
    if (!orgId) {
      throw new BadRequestException('Workspace does not belong to an organization');
    }

    const org = await this.prisma.organization.findFirst({
      where: { id: orgId },
    });

    if (!org) {
      throw new BadRequestException('Organization not found for this workspace');
    }

    // Store orgId in the request object
    req.orgId = org.id;
    next();
  }
}
