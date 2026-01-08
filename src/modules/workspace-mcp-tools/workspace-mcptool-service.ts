import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { WorkspaceMcpTool } from '@prisma-client';
import { PrismaService } from '@prisma/prisma.service';

@Injectable()
export class WorkspaceMcpToolService {
  constructor(private readonly prisma: PrismaService) {}

  async toggleToolForWorkspace(
    workspaceId: string,
    toolId: string,
    dto: { enabled: boolean },
  ): Promise<
    | WorkspaceMcpTool
    | { workspaceId: string; mcpToolId: string; message: string }
    | { message: string }
  > {
    const workSpace = await this.prisma.workspace.findUnique({
      where: { id: workspaceId },
    });

    if (!workSpace) {
      throw new HttpException('Workspace not found', HttpStatus.NOT_FOUND);
    }
    const existing = await this.prisma.workspaceMcpTool.findUnique({
      where: { workspaceId_mcpToolId: { workspaceId, mcpToolId: toolId } },
    });

    if (existing && !dto.enabled) {
      throw new HttpException('Tool already disabled for workspace', HttpStatus.BAD_REQUEST);
    }

    if (!existing && dto.enabled) {
      throw new HttpException('Tool already enabled for workspace', HttpStatus.BAD_REQUEST);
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
}
