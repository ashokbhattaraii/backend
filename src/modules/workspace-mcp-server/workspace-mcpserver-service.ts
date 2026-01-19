import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { Workspace } from '@prisma-client';
import { PrismaService } from '@prisma/prisma.service';

@Injectable()
export class WorkspaceMcpServerService {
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

  async createWorkspaceMcpserver(
    workspaceId: string,
    mcpServerId: string,
    authentication: Record<string, string>,
  ) {
    await this.getWorkspaceOrThrow(workspaceId);
    return this.prisma.workspaceMcpServer.create({
      data: {
        workspaceId,
        mcpServerId,
        authentication,
      },
    });
  }

  async toggleWorkspaceMcpserver(id: string, workspaceId: string, dto: { isActive: boolean }) {
    await this.getWorkspaceOrThrow(workspaceId);
    const disabledRecord = await this.prisma.workspaceMcpServer.findUnique({
      where: { id, isActive: false },
    });

    const isCurrentlyEnabled = !disabledRecord;

    if (dto.isActive === isCurrentlyEnabled) {
      throw new HttpException(
        `MCP Server is already ${dto.isActive ? 'enabled' : 'disabled'} for this workspace`,
        HttpStatus.BAD_REQUEST,
      );
    }
    return this.prisma.workspaceMcpServer.update({
      where: { id },
      data: {
        isActive: dto.isActive,
      },
    });
  }

  async updateWorkspaceMcpserver(
    id: string,
    workspaceId: string,
    authentication: Record<string, string>,
  ) {
    await this.getWorkspaceOrThrow(workspaceId);
    return this.prisma.workspaceMcpServer.update({
      where: { id },
      data: {
        authentication,
      },
    });
  }

  async deleteWorkspaceMcpserver(workspaceId: string, mcpServerId: string) {
    await this.getWorkspaceOrThrow(workspaceId);
    return this.prisma.workspaceMcpServer.deleteMany({
      where: {
        workspaceId,
        mcpServerId,
      },
    });
  }
}
