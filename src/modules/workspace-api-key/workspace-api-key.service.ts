import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { generateApiKey } from 'src/utils/api-key.util';
import type {
  CreateWorkspaceApiKeyInput,
  CreateWorkspaceApiKeyResult,
  WorkspaceApiKeyListItem,
  ValidateWorkspaceApiKeyResult,
} from './workspace-api-key.interface';
import { API_KEY_PREFIX } from '@common/constants/api-key';

@Injectable()
export class WorkspaceApiKeyService {
  constructor(private readonly prisma: PrismaService) {}

  async createApiKey(input: CreateWorkspaceApiKeyInput): Promise<CreateWorkspaceApiKeyResult> {
    const { slug, name, createdBy } = input;
    // Lookup workspace by slug

    const workspace = await this.prisma.workspace.findUnique({
      where: { slug },
    });

    if (!workspace) {
      throw new NotFoundException('Workspace not found for provided slug');
    }
    // Generate random key
    const rawKey = generateApiKey();

    const response = await this.prisma.workspaceApiKey.create({
      data: {
        workspaceId: workspace.id,
        name: name || 'default',
        keyHash: rawKey,
        prefix: API_KEY_PREFIX,
        createdBy,
        isActive: true,
      },
    });

    const { workspaceId: _workspaceId, ...safeApiKey } = response;

    return {
      ...safeApiKey,
      apiKey: rawKey,
    };
  }

  async getApiKeys(tenantId: string): Promise<WorkspaceApiKeyListItem[]> {
    const workspace = await this.prisma.workspace.findUnique({
      where: { slug: tenantId },
    });

    if (!workspace) {
      throw new NotFoundException('Workspace not found for provided slug');
    }

    const apiKeys = await this.prisma.workspaceApiKey.findMany({
      where: { workspaceId: workspace.id },
      orderBy: { createdAt: 'desc' },
    });

    // Get user details for each API key
    const apiKeysWithUserInfo = await Promise.all(
      apiKeys.map(async (apiKey) => {
        const users = await this.prisma.$queryRaw<{ email: string }[]>`
          SELECT email
          FROM auth.users
          WHERE id = ${apiKey.createdBy}::uuid
          LIMIT 1
        `;

        return {
          id: apiKey.id,
          name: apiKey.name,
          apiKey: apiKey.keyHash,
          createdAt: apiKey.createdAt,
          lastUsedAt: apiKey.lastUsedAt,
          createdBy: users[0]?.email ?? 'Unknown User',
        };
      }),
    );

    return apiKeysWithUserInfo;
  }

  async validateApiKey(tenantId: string, apiKey: string): Promise<ValidateWorkspaceApiKeyResult> {
    if (!apiKey?.startsWith(API_KEY_PREFIX)) {
      throw new ForbiddenException('Invalid API key format');
    }

    const workspace = await this.prisma.workspace.findUnique({
      where: { slug: tenantId },
    });

    if (!workspace) {
      throw new NotFoundException('Workspace not found');
    }

    const apiKeyRecord = await this.prisma.workspaceApiKey.findFirst({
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
    await this.prisma.workspaceApiKey.update({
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
    const apiKey = await this.prisma.workspaceApiKey.findUnique({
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
    await this.prisma.workspaceApiKey.delete({ where: { id } });
    return { message: 'API key deleted successfully', id };
  }
}
