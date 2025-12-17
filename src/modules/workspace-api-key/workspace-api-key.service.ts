import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { randomBytes } from 'crypto';

@Injectable()
export class OrganizationApiKeyService {
  constructor(private prisma: PrismaService) {}

  async createApiKey(dto: { slug: string; name?: string; createdBy: string }) {
    const { slug, name, createdBy } = dto;
    // Lookup workspace by slug
    const workspace = await this.prisma.workspace.findUnique({
      where: { slug },
    });
    if (!workspace) {
      throw new Error('workspace not found for provided slug');
    }
    // Generate random key
    const rawKey = 'rk_' + randomBytes(32).toString('hex');
    const response = await this.prisma.organizationApiKey.create({
      data: {
        workspaceId: workspace.id,
        name: name || 'default',
        keyHash: rawKey,
        prefix: 'rk_',
        createdBy,
      },
    });
    const { workspaceId, ...safeApiKey } = response;
    return {
      ...safeApiKey,
      apiKey: rawKey,
    };
  }

  async getApiKeys(tenantId: string) {
    // Lookup workspace by slug
    const workspace = await this.prisma.workspace.findUnique({
      where: { slug: tenantId },
    });
    if (!workspace) {
      throw new NotFoundException('Workspace not found for provided slug');
    }

    const apiKeys = await this.prisma.organizationApiKey.findMany({
      where: { workspaceId: workspace.id },
      select: {
        id: true,
        name: true,
        keyHash: true,
        createdAt: true,
        lastUsedAt: true,
        createdBy: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    // Get user details for each API key
    const apiKeysWithUserInfo = await Promise.all(
      apiKeys.map(async (apiKey) => {
        const users = await this.prisma.$queryRaw<
          { email: string }[]
        >`SELECT email FROM auth.users WHERE id = ${apiKey.createdBy}::uuid LIMIT 1`;
        const user = users[0];

        return {
          id: apiKey.id,
          name: apiKey.name,
          apiKey: apiKey.keyHash,
          createdAt: apiKey.createdAt,
          lastUsedAt: apiKey.lastUsedAt,
          createdBy: user?.email || 'Unknown User',
        };
      }),
    );

    return apiKeysWithUserInfo;
  }

  async validateApiKey(tenantId: string, apiKey: string) {
    if (!apiKey || !apiKey.startsWith('rk_')) {
      throw new ForbiddenException('Invalid API key format');
    }

    if (!tenantId) {
      throw new ForbiddenException('Tenant ID is required');
    }

    // Lookup workspace by slug (tenantId)
    const workspace = await this.prisma.workspace.findUnique({
      where: { slug: tenantId },
    });
    if (!workspace) {
      throw new NotFoundException(
        'Organization not found for provided tenant ID',
      );
    }

    // Find API key by direct comparison for this organization
    const apiKeyRecord = await this.prisma.organizationApiKey.findFirst({
      where: {
        workspaceId: workspace.id,
        keyHash: apiKey,
        isActive: true,
      },
      include: {
        workspace: true,
      },
    });

    if (!apiKeyRecord) {
      throw new ForbiddenException('Invalid API key for this workspace');
    }

    // Update last used timestamp
    await this.prisma.organizationApiKey.update({
      where: { id: apiKeyRecord.id },
      data: { lastUsedAt: new Date() },
    });

    return {
      workspaceId: apiKeyRecord.workspaceId,
      workspace: apiKeyRecord.workspace,
      apiKeyId: apiKeyRecord.id,
    };
  }

  async deleteApiKey(id: string, tenantId: string) {
    // Find the API key and ensure it belongs to the tenant
    const apiKey = await this.prisma.organizationApiKey.findUnique({
      where: { id },
    });
    if (!apiKey) {
      throw new NotFoundException('API key not found');
    }
    // Lookup workspace by tenantId (slug)
    const workspace = await this.prisma.workspace.findUnique({
      where: { slug: tenantId },
    });
    if (!workspace || apiKey.workspaceId !== workspace.id) {
      throw new ForbiddenException('API key does not belong to this tenant');
    }
    await this.prisma.organizationApiKey.delete({ where: { id } });
    return { message: 'API key deleted successfully', id };
  }
}
