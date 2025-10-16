import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class OrgService {
  constructor(private prisma: PrismaService) {}

  async createOrganization(name: string, tenantId: string, ownerId: string) {
    if (!name) throw new BadRequestException('Organization name is required');

    // Create the organization
    const slug = `${name.toLowerCase().replace(/\s+/g, '-')}-${Date.now()}`;
    const org = await this.prisma.organization.create({
      data: { name, slug, ownerId },
    });

    // Find the workspace by tenantId (workspace.slug)
    const workspace = await this.prisma.workspace.findUnique({
      where: { slug: tenantId },
    });

    if (!workspace) throw new BadRequestException('Workspace not found');

    return await this.prisma.$transaction(async (prisma) => {
      await prisma.workspace.update({
        where: { id: workspace.id },
        data: { orgId: org.id },
      });

      await prisma.userWorkspaceRole.updateMany({
        where: { workspaceId: workspace.id },
        data: { orgId: org.id },
      });

      await prisma.workspaceSettings.update({
        where: { workspaceId: workspace.id },
        data: { orgId: org.id },
      });

      return org;
    });
  }

  async getOrganizationById(ownerId: string, id: string) {
    const org = await this.prisma.organization.findUnique({
      where: { id, ownerId },
      include: {
        workspaces: true,
      },
    });

    if (!org) {
      throw new NotFoundException(
        'Organization not found or not owned by user',
      );
    }

    return org;
  }

  async checkOwnership(ownerId: string, orgId: string) {
    const org = await this.prisma.organization.findFirst({
      where: {
        id: orgId,
        ownerId: ownerId,
      },
    });

    return org?.id ? true : false;
  }

  async listOrganizations(userId: string) {
    return this.prisma.organization.findMany({
      where: { ownerId: userId },
      orderBy: { createdAt: 'desc' },
      include: {
        workspaces: true,
      },
    });
  }

  async listOrganizationWorkspaces(userId: string, orgId: string) {
    // Ensure the org belongs to the user
    const org = await this.prisma.organization.findFirst({
      where: { id: orgId, ownerId: userId },
      include: { workspaces: true },
    });

    if (!org) {
      throw new NotFoundException(
        'Organization not found or not owned by user',
      );
    }

    return org.workspaces;
  }

  async deleteOrganization(orgId: string, userId: string) {
    const org = await this.prisma.organization.findUnique({
      where: { id: orgId },
      include: { workspaces: true },
    });

    if (!org) throw new BadRequestException('Organization not found');
    if (org.ownerId !== userId) throw new BadRequestException('Not authorized');

    // Delete all linked workspaces first
    await this.prisma.workspace.deleteMany({
      where: { orgId },
    });

    // Then delete organization
    await this.prisma.organization.delete({ where: { id: orgId } });

    return { message: `Organization "${org.name}" deleted successfully` };
  }
}
