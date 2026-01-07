import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@prisma/prisma.service';
import { McpServerService } from '../mcp-server/mcp-server.service';
import { MCPClientService } from './mcp-client.service';
import { MCPServerConfig } from './mcp-client.interface';
import { MCPToolInfo, MCPToolFilterOptions } from './mcp-tool.interface';
import { McpServerWithToolsResponse } from '@modules/mcp-server/mcp-server.interface';

@Injectable()
export class McpToolService {
  private readonly logger = new Logger(McpToolService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mcpClient: MCPClientService,
    private readonly mcpServerService: McpServerService,
  ) {}

  /**
   * Get all tools from all active MCP servers
   * @param filterOptions Optional filter options to enable/disable specific tools
   */
  async getMcpTools(filterOptions?: MCPToolFilterOptions): Promise<MCPToolInfo[]> {
    const servers = await this.mcpServerService.listMcpServers();
    const activeServers = servers.filter((server) => server.isActive);

    const allTools: MCPToolInfo[] = [];

    for (const server of activeServers) {
      try {
        // Get full server details including authentication
        const fullServer = await this.prisma.mcpServer.findUnique({
          where: { id: server.id },
        });

        if (!fullServer) continue;

        const config: MCPServerConfig = {
          serverUrl: fullServer.url,
          headers: (fullServer.authentication as Record<string, string>) || {},
          ...(filterOptions && {
            enabledTools: filterOptions.enabledTools,
            disabledTools: filterOptions.disabledTools,
          }),
        };

        const tools = await this.mcpClient.listMCPTools(config);

        // Add server context to tools
        const toolsWithServer = tools.map((tool) => ({
          ...tool,
          serverId: server.id,
          serverName: server.name,
          sectorName: server.sectorName,
        }));

        allTools.push(...toolsWithServer);
      } catch (error) {
        this.logger.warn(
          `Failed to fetch tools from server ${server.name} (${server.id}): ${error instanceof Error ? error.message : 'unknown error'}`,
        );
      }
    }

    return allTools;
  }

  /**
   * Get tools from a specific MCP server
   * @param serverId MCP Server ID
   * @param filterOptions Optional filter options to enable/disable specific tools
   */
  async getToolsByServerId(
    serverId: string,
    filterOptions?: MCPToolFilterOptions,
  ): Promise<MCPToolInfo[]> {
    const server = await this.prisma.mcpServer.findUnique({
      where: { id: serverId },
    });

    if (!server) {
      throw new NotFoundException(`MCP Server not found: ${serverId}`);
    }

    if (!server.isActive) {
      throw new NotFoundException(`MCP Server is not active: ${serverId}`);
    }

    const config: MCPServerConfig = {
      serverUrl: server.url,
      headers: (server.authentication as Record<string, string>) || {},
      ...(filterOptions && {
        enabledTools: filterOptions.enabledTools,
        disabledTools: filterOptions.disabledTools,
      }),
    };

    const tools = await this.mcpClient.listMCPTools(config);

    // Add server context to tools
    return tools.map((tool) => ({
      ...tool,
      serverId: server.id,
      serverName: server.name,
      sectorName: server.sectorName,
    }));
  }

  /**
   * Get tools from a specific MCP server by sector name
   * @param sectorName Sector name
   * @param filterOptions Optional filter options to enable/disable specific tools
   */
  async getToolsBySectorName(sectorName: string): Promise<McpServerWithToolsResponse[]> {
    const server = await this.mcpServerService.getMcpServerBySectorName(sectorName);

    if (!server) {
      throw new NotFoundException(`MCP Server not found for sector: ${sectorName}`);
    }
    return server;
  }
}
