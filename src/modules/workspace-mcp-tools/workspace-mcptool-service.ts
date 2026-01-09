import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { Workspace } from '@prisma-client';
import { PrismaService } from '@prisma/prisma.service';
import { DisabledToolsResponse, ToggleResponse } from './workspace-mcptool.interfce';

@Injectable()
export class WorkspaceMcpToolService {
  constructor(private readonly prisma: PrismaService) {}

  private async getWorkspaceOrThrow(workspaceId: string): Promise<Workspace> {
    const workSpace = await this.prisma.workspace.findUnique({
      where: { id: workspaceId },
    });
    if (!workSpace) {
      throw new HttpException('Workspace not found', HttpStatus.NOT_FOUND);
    }
    return workSpace;
  }

  async toggleToolForWorkspace(
    workspaceId: string,
    toolId: string,
    dto: { enabled: boolean },
  ): Promise<ToggleResponse> {
    await this.getWorkspaceOrThrow(workspaceId);
    const disabledRecord = await this.prisma.workspaceMcpTool.findUnique({
      where: { workspaceId_mcpToolId: { workspaceId, mcpToolId: toolId } },
    });

    const isCurrentlyEnabled = !disabledRecord;

    if (dto.enabled === isCurrentlyEnabled) {
      throw new HttpException(
        `Tool is already ${dto.enabled ? 'enabled' : 'disabled'} for this workspace`,
        HttpStatus.BAD_REQUEST,
      );
    }

    if (dto.enabled) {
      await this.prisma.workspaceMcpTool.delete({
        where: { workspaceId_mcpToolId: { workspaceId, mcpToolId: toolId } },
      });
      return { workspaceId, mcpToolId: toolId, message: 'Tool disabled for workspace' };
    }
    return this.prisma.workspaceMcpTool.create({
      data: {
        ...dto,
        workspaceId,
        mcpToolId: toolId,
      },
    });
  }

  async _getDisabledToolsForWorkspace(workspaceId: string): Promise<DisabledToolsResponse[]> {
    const workspace = await this.getWorkspaceOrThrow(workspaceId);
    const disabledTools = await this.prisma.mcpServer.findMany({
      where: {
        sectorName: workspace.sector ?? '',
        isActive: true,
      },
      include: {
        mcpTools: {
          where: { isActive: true },
          include: {
            workspaceTools: {
              where: { workspaceId },
            },
          },
        },
      },
    });

    return disabledTools.map((server) => {
      const disabledToolNames = server.mcpTools
        .filter((tool) => tool.workspaceTools.length > 0)
        .map((tool) => tool.name);

      return {
        name: server.name,
        url: server.url,
        headers: server.authentication,
        disabledTools: disabledToolNames,
      };
    });
  }
}
