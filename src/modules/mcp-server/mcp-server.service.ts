import { Injectable } from '@nestjs/common';
import { PrismaService } from '@prisma/prisma.service';
import { McpServer } from './mcp-server.interface';

@Injectable()
export class McpServerService {
  constructor(private readonly prisma: PrismaService) {}

  async createMcpServer(
    name: string,
    url: string,
    mcpAuthToken: string,
    sectorName: string,
  ): Promise<McpServer> {
    return this.prisma.mcpServer.create({
      data: {
        name,
        url,
        sectorName,
        mcpAuthToken,
      },
    });
  }

  async listMcpServers(): Promise<McpServer[]> {
    return this.prisma.mcpServer.findMany();
  }

  async getMcpServerById(id: string): Promise<McpServer | null> {
    return this.prisma.mcpServer.findUnique({
      where: { id },
    });
  }

  async getMcpServerBySectorName(sectorName: string): Promise<McpServer | null> {
    return this.prisma.mcpServer.findUnique({
      where: { sectorName },
    });
  }

  async deleteMcpServer(id: string): Promise<McpServer> {
    return this.prisma.mcpServer.delete({
      where: { id },
    });
  }
}
