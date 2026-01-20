import { McpServerService } from '@modules/mcp-server/mcp-server.service';
import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { McpServer, Workspace, WorkspaceMcpServer } from '@prisma-client';
import { PrismaService } from '@prisma/prisma.service';
import { UUID } from 'node:crypto';

@Injectable()
export class WorkspaceMcpServerService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mcpServerService: McpServerService,
  ) {}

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

    const mcpServer = await this.prisma.mcpServer.findUnique({
      where: { id: mcpServerId },
    });

    if (!mcpServer) {
      throw new HttpException('MCP Server not found', HttpStatus.NOT_FOUND);
    }

    if (mcpServer.type === 'EXTERNAL') {
      const validation = await this.mcpServerService.validateMcpServer(
        mcpServer.url,
        authentication || {},
      );
      if (!validation.valid) {
        throw new HttpException(
          `MCP Server validation failed: ${validation.error}. Please check the URL and ensure the server is accessible and working.`,
          HttpStatus.BAD_REQUEST,
        );
      }
    }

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
    const servers = await this.prisma.workspaceMcpServer.findMany({
      where: { workspaceId },
      include: {
        mcpServer: {
          include: {
            mcpTools: {
              include: { workspaceTools: { where: { workspaceId }, select: { id: true } } },
            },
          },
        },
      },
    });

    return servers.map((server) => {
      const mcpServer = { ...server.mcpServer, enabled: server.isActive };
      const toolsWithState = mcpServer.mcpTools.map((tool) => {
        const isEnabled = tool.workspaceTools.length === 0;
        return {
          ...tool,
          enabled: isEnabled,
          workspaceTools: undefined,
        };
      });
      return {
        ...server,
        mcpServer: {
          ...mcpServer,
          mcpTools: toolsWithState,
        },
      };
    });
  }

  async listAvailableServers(workspaceId: UUID): Promise<McpServer[]> {
    await this.getWorkspaceOrThrow(workspaceId);
    return await this.prisma.mcpServer.findMany({
      where: {
        workspaceServers: { none: { workspaceId } },
        isActive: true,
      },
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
