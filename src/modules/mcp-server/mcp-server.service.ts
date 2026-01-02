import { Injectable } from '@nestjs/common';
import { McpServer, Prisma } from '@prisma-client';
import { PrismaService } from '@prisma/prisma.service';
import { MCP_SERVER_PUBLIC_SELECT, McpServerResponse } from './mcp-server.interface';

@Injectable()
export class McpServerService {
  constructor(private readonly prisma: PrismaService) {}

  async createMcpServer(
    name: string,
    url: string,
    authentication: Record<string, string>,
    sectorName: string,
  ): Promise<McpServerResponse> {
    return this.prisma.mcpServer.create({
      data: {
        name,
        url,
        sectorName,
        authentication,
      },
      select: MCP_SERVER_PUBLIC_SELECT,
    });
  }

  async listMcpServers(): Promise<McpServerResponse[]> {
    return this.prisma.mcpServer.findMany({
      select: MCP_SERVER_PUBLIC_SELECT,
    });
  }

  async getMcpServerById(id: string): Promise<McpServerResponse | null> {
    return this.prisma.mcpServer.findUnique({
      where: { id },
      select: MCP_SERVER_PUBLIC_SELECT,
    });
  }

  async getMcpServerBySectorName(sectorName: string): Promise<McpServer | null> {
    return this.prisma.mcpServer.findUnique({
      where: { sectorName },
      // select: MCP_SERVER_PUBLIC_SELECT,
    });
  }

  async updateMcpServer(id: string, data: Prisma.McpServerUpdateInput): Promise<McpServerResponse> {
    const mcpServer = await this.prisma.mcpServer.findUnique({
      where: { id },
    });
    if (!mcpServer) {
      throw new Error('MCP Server not found');
    }
    return this.prisma.mcpServer.update({
      where: { id },
      data,
      select: MCP_SERVER_PUBLIC_SELECT,
    });
  }

  async toggleMcpServer(id: string): Promise<{ id: string; isActive: boolean; message: string }> {
    const result = await this.prisma.mcpServer.findUnique({
      where: { id },
    });
    if (!result) {
      throw new Error('MCP Server not found');
    }
    await this.prisma.mcpServer.update({
      where: { id },
      data: { isActive: !result.isActive },
    });
    return {
      id: result.id,
      isActive: !result.isActive,
      message: 'MCP Server status toggled successfully',
    };
  }

  async deleteMcpServer(id: string): Promise<McpServerResponse> {
    const mcpServer = await this.prisma.mcpServer.findUnique({
      where: { id },
    });
    if (!mcpServer) {
      throw new Error('MCP Server not found');
    }
    return this.prisma.mcpServer.delete({
      where: { id },
      select: MCP_SERVER_PUBLIC_SELECT,
    });
  }
}
