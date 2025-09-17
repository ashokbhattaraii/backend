import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateApiKeyDto } from './dto';
import * as bcrypt from 'bcrypt';
import { randomBytes } from 'crypto';

@Injectable()
export class OrganizationApiKeyService {
  constructor(private prisma: PrismaService) {}

  async createApiKey(dto: { slug: string; name?: string; createdBy: string }) {
    const { slug, name, createdBy } = dto;
    // Lookup organization by slug
    const org = await this.prisma.organization.findUnique({ where: { slug } });
    if (!org) {
      throw new Error('Organization not found for provided slug');
    }
    // Generate random key
    const rawKey = 'rk_' + randomBytes(32).toString('hex');
    const keyHash = await bcrypt.hash(rawKey, 10);
    const response = await this.prisma.organizationApiKey.create({
      data: {
        orgId: org.id,
        name: name || 'default',
        keyHash,
        prefix: 'rk_',
        createdBy,
      },
    });

    const { keyHash: _, orgId, ...safeApiKey } = response;

    return {
       ...safeApiKey,
      apiKey: rawKey, 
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
    // Lookup organization by tenantId (slug)
    const org = await this.prisma.organization.findUnique({ where: { slug: tenantId } });
    if (!org || apiKey.orgId !== org.id) {
      throw new ForbiddenException('API key does not belong to this tenant');
    }
    await this.prisma.organizationApiKey.delete({ where: { id } });
    return { message: 'API key deleted successfully', id };
  }
}
