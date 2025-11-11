import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';

@Injectable()
export class WorkspaceSettingsService {
  constructor(private prisma: PrismaService) {}

  async getWorkspaceSettings(workspaceId: string) {
    const workspace = await this.prisma.workspace.findUnique({
      where: { slug: workspaceId },
    });
    if (!workspace) {
      throw new NotFoundException('Workspace not found for provided slug');
    }
    const workspaceSettings = await this.prisma.workspaceSettings.findUnique({
      where: { workspaceId: workspace.id },
    });
    return workspaceSettings;
  }

  async updateWorkspaceSettings(tenantId: string, data: any) {
    const workSpace = await this.prisma.workspace.findUnique({
      where: { slug: tenantId },
    });
    if (!workSpace) {
      throw new NotFoundException('Workspace not found for provided slug');
    }

    const workspaceSetting = await this.prisma.workspaceSettings.findUnique({
      where: { workspaceId: workSpace.id },
    });

    if (!workspaceSetting) {
      throw new NotFoundException('Workspace settings not found');
    }
    if (!workSpace || workspaceSetting.workspaceId !== workSpace.id) {
      throw new ForbiddenException(
        'Workspace settings do not belong to the specified workspace',
      );
    }
    const updatedSettings = await this.prisma.workspaceSettings.update({
      where: { id: workspaceSetting.id },
      data,
    });
    return updatedSettings;
  }
}
