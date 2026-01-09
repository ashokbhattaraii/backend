import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { WorkspaceMcpTool } from '@prisma-client';
import { PrismaService } from '@prisma/prisma.service';

@Injectable()
export class WorkspaceMcpToolService {
  constructor(private readonly prisma: PrismaService) {}

  private async getWorkspaceOrThrow(workspaceId: string) {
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
  ): Promise<
    | WorkspaceMcpTool
    | { workspaceId: string; mcpToolId: string; message: string }
    | { message: string }
  > {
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

  async _getDisabledToolsForWorkspace(workspaceId: string): Promise<string[]> {
    await this.getWorkspaceOrThrow(workspaceId);
    const disabledTools = await this.prisma.workspaceMcpTool.findMany({
      where: { workspaceId },
      select: {
        mcpTool: { select: { name: true } },
      },
    });
    return disabledTools.map((tool) => tool.mcpTool.name);
  }
}
