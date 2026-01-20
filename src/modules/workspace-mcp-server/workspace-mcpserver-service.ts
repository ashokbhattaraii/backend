import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { Workspace, WorkspaceMcpServer } from '@prisma-client';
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
    authentication?: Record<string, string>,
  ): Promise<WorkspaceMcpServer> {
    await this.getWorkspaceOrThrow(workspaceId);
    return this.prisma.workspaceMcpServer.create({
      data: {
        workspaceId,
        mcpServerId,
        authentication: authentication || undefined,
      },
    });
  }

  async listWorkspaceMcpservers(workspaceId: string): Promise<WorkspaceMcpServer[]> {
    await this.getWorkspaceOrThrow(workspaceId);
    return this.prisma.workspaceMcpServer.findMany({
      where: { workspaceId },
    });
  }

  async getWorkspaceMcpserverById(id: string, workspaceId: string): Promise<WorkspaceMcpServer> {
    await this.getWorkspaceOrThrow(workspaceId);
    const mcpserver = await this.prisma.workspaceMcpServer.findUnique({
      where: { id },
    });
    if (!mcpserver) {
      throw new HttpException('Workspace MCP Server not found', HttpStatus.NOT_FOUND);
    }
    if (mcpserver.workspaceId !== workspaceId) {
      throw new HttpException('Access denied', HttpStatus.FORBIDDEN);
    }
    return mcpserver;
  }

  async toggleWorkspaceMcpserver(
    id: string,
    workspaceId: string,
    dto: { isActive: boolean },
  ): Promise<{ id: string; workspaceId: string; message: string }> {
    await this.getWorkspaceOrThrow(workspaceId);

    const server = await this.prisma.workspaceMcpServer.findUnique({
      where: { id },
    });

    if (!server) {
      throw new HttpException('Workspace MCP Server not found', HttpStatus.NOT_FOUND);
    }

    if (server.workspaceId !== workspaceId) {
      throw new HttpException('Access denied', HttpStatus.FORBIDDEN);
    }

    if (server.isActive === dto.isActive) {
      throw new HttpException(
        `MCP Server is already ${dto.isActive ? 'enabled' : 'disabled'} for this workspace`,
        HttpStatus.BAD_REQUEST,
      );
    }

    await this.prisma.workspaceMcpServer.update({
      where: { id },
      data: {
        isActive: dto.isActive,
      },
    });

    return {
      id,
      workspaceId,
      message: `MCP Server ${dto.isActive ? 'enabled' : 'disabled'} for workspace`,
    };
  }

  async updateWorkspaceMcpserver(
    id: string,
    workspaceId: string,
    authentication: Record<string, string>,
  ): Promise<WorkspaceMcpServer> {
    await this.getWorkspaceOrThrow(workspaceId);

    const server = await this.prisma.workspaceMcpServer.findUnique({
      where: { id },
    });

    if (!server) {
      throw new HttpException('Workspace MCP Server not found', HttpStatus.NOT_FOUND);
    }

    if (server.workspaceId !== workspaceId) {
      throw new HttpException('Access denied', HttpStatus.FORBIDDEN);
    }

    return this.prisma.workspaceMcpServer.update({
      where: { id },
      data: {
        authentication,
      },
    });
  }

  async deleteWorkspaceMcpserver(id: string, workspaceId: string): Promise<WorkspaceMcpServer> {
    await this.getWorkspaceOrThrow(workspaceId);

    const server = await this.prisma.workspaceMcpServer.findUnique({
      where: { id },
    });

    if (!server) {
      throw new HttpException('Workspace MCP Server not found', HttpStatus.NOT_FOUND);
    }

    if (server.workspaceId !== workspaceId) {
      throw new HttpException('Access denied', HttpStatus.FORBIDDEN);
    }

    return this.prisma.workspaceMcpServer.delete({
      where: { id },
    });
  }
}
