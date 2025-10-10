import {
  Injectable,
  NestMiddleware,
  UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class TenantMiddleware implements NestMiddleware {
  constructor(private prisma: PrismaService) {}

  async use(req: any, res: any, next: () => void) {
    // Skip tenant check for auth routes, docs, and org creation
    const url = req.url || '';
    if (
      url.startsWith('/api/v1/auth') ||
      url.startsWith('/api/docs') ||
      url.startsWith('/api/v1/admin') ||
      url.startsWith('/api/v1/embeddings/admin') ||
      url.startsWith('/api/v1/orgs/my-workspaces') ||
      (url === '/api/v1/orgs' && req.method === 'POST') ||
      url.startsWith('/api/v1/rag/health')
    ) {
      next();
      return;
    }

    const tenantId = req.headers['x-tenant-id'] as string | undefined;
    if (!tenantId) {
      throw new UnauthorizedException('Missing x-tenant-id header');
    }

    const organization = await this.prisma.organization.findUnique({
      where: { slug: tenantId },
    });
    if (!organization) {
      throw new UnauthorizedException('Organization not found');
    }
    req.organization = organization;
    next();
  }
}
