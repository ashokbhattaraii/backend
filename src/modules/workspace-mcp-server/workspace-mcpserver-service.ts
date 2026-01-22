import { McpServerService } from '@modules/mcp-server/mcp-server.service';
import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { McpServer, Workspace, WorkspaceMcpServer } from '@prisma-client';
import { PrismaService } from '@prisma/prisma.service';
import { UUID } from 'node:crypto';
import {
  ToggleResponse,
  ToggleWorkspaceMcpServerPayload,
  UpdateWorkspaceMcpServerPayload,
  WorkspaceMcpServerPayload,
} from './workspace-mcpserver.interface';

@Injectable()
export class WorkspaceMcpServerService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mcpServerService: McpServerService,
  ) {}

  private async getWorkspaceOrThrow(workspaceId: UUID): Promise<Workspace> {
    const workSpace = await this.prisma.workspace.findUnique({
      where: { id: workspaceId },
    });
    if (!workSpace) {
      throw new HttpException('Workspace not found', HttpStatus.NOT_FOUND);
    }
    return workSpace;
  }

  async createWorkspaceMcpserver(
    workspaceId: UUID,
    payload: WorkspaceMcpServerPayload,
  ): Promise<WorkspaceMcpServer> {
    const { mcpServerId, authentication } = payload;
    await this.getWorkspaceOrThrow(workspaceId);

    const mcpServer = await this.prisma.mcpServer.findUnique({
      where: { id: mcpServerId },
    });

    if (!mcpServer) {
      throw new HttpException('MCP Server not found', HttpStatus.NOT_FOUND);
    }

    // EXTERNAL servers require authentication
    if (mcpServer.type === 'EXTERNAL') {
      if (!authentication || Object.keys(authentication).length === 0) {
        throw new HttpException(
          'Authentication credentials are required for EXTERNAL servers',
          HttpStatus.BAD_REQUEST,
        );
      }

      // Validate external server connectivity with workspace credentials
      const validation = await this.mcpServerService.validateMcpServer(
        mcpServer.url,
        authentication,
      );
      if (!validation.valid) {
        throw new HttpException(
          `MCP Server validation failed: ${validation.error}. Please check your credentials.`,
          HttpStatus.BAD_REQUEST,
        );
      }
    }

    try {
      return await this.prisma.workspaceMcpServer.create({
        data: {
          workspaceId,
          mcpServerId,
          // Store credentials only for EXTERNAL; INTERNAL uses platform-managed auth
          authentication: mcpServer.type === 'EXTERNAL' ? authentication : undefined,
          isActive: true,
        },
      });
    } catch (error: unknown) {
      if (error && typeof error === 'object' && 'code' in error && error.code === 'P2002') {
        throw new HttpException('Server is already added to this workspace', HttpStatus.CONFLICT);
      }
      throw error;
    }
  }

  async listWorkspaceMcpservers(workspaceId: UUID): Promise<WorkspaceMcpServer[]> {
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
      orderBy: { createdAt: 'asc' },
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
      include: {
        mcpTools: true,
      },
    });
  }

  async getWorkspaceMcpserverById(id: UUID, workspaceId: UUID): Promise<WorkspaceMcpServer> {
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
    id: UUID,
    workspaceId: UUID,
    dto: ToggleWorkspaceMcpServerPayload,
  ): Promise<ToggleResponse> {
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
    id: UUID,
    workspaceId: UUID,
    payload: UpdateWorkspaceMcpServerPayload,
  ): Promise<WorkspaceMcpServer> {
    const { authentication } = payload;
    await this.getWorkspaceOrThrow(workspaceId);

    const server = await this.prisma.workspaceMcpServer.findUnique({
      where: { id },
      include: {
        mcpServer: {
          select: {
            type: true,
            url: true,
          },
        },
      },
    });

    if (!server) {
      throw new HttpException('Workspace MCP Server not found', HttpStatus.NOT_FOUND);
    }

    if (server.workspaceId !== workspaceId) {
      throw new HttpException('Access denied', HttpStatus.FORBIDDEN);
    }

    // Only allow updating credentials for EXTERNAL servers
    if (server.mcpServer.type !== 'EXTERNAL') {
      throw new HttpException(
        'Cannot update credentials for INTERNAL servers',
        HttpStatus.BAD_REQUEST,
      );
    }

    // Validate credentials before updating
    const validation = await this.mcpServerService.validateMcpServer(
      server.mcpServer.url,
      authentication,
    );
    if (!validation.valid) {
      throw new HttpException(
        `MCP Server validation failed: ${validation.error}. Please check your credentials.`,
        HttpStatus.BAD_REQUEST,
      );
    }

    return this.prisma.workspaceMcpServer.update({
      where: { id },
      data: {
        authentication,
      },
    });
  }

  async deleteWorkspaceMcpserver(id: UUID, workspaceId: UUID): Promise<WorkspaceMcpServer> {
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
