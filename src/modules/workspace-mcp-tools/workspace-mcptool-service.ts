import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { WorkspaceMcpTool } from '@prisma-client';
import { JsonValue } from '@prisma/client/runtime/client';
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

    // console.log(await this._getDisabledToolsForWorkspace(workspaceId));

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

  async _getDisabledToolsForWorkspace(workspaceId: string): Promise<
    {
      name: string;
      url: string;
      headers: JsonValue;
      disabledTools: string[];
    }[]
  > {
    await this.getWorkspaceOrThrow(workspaceId);
    const disabledRecords = await this.prisma.workspaceMcpTool.findMany({
      where: { workspaceId },
      select: {
        mcpTool: {
          select: {
            name: true,
            mcpServer: {
              select: {
                url: true,
                authentication: true,
              },
            },
          },
        },
      },
    });
    // console.log(disabledRecords, 'disabled records');
    // Group disabled tools by MCP server
    const serverMap: Record<
      string,
      {
        name: string;
        url: string;
        headers: JsonValue;
        disabledTools: string[];
      }
    > = {};

    for (const record of disabledRecords) {
      const { mcpTool } = record;
      if (!mcpTool || !mcpTool.mcpServer) continue;
      const { name, mcpServer } = mcpTool;
      const key = mcpServer.url;
      if (!serverMap[key]) {
        serverMap[key] = {
          name,
          url: mcpServer.url,
          headers: mcpServer.authentication,
          disabledTools: [],
        };
      }
      serverMap[key].disabledTools.push(name);
    }

    return Object.values(serverMap);
  }
}
