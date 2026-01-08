import { HttpException, HttpStatus, Injectable, Logger } from '@nestjs/common';
import { McpTool, Prisma } from '@prisma-client';
import { PrismaService } from '@prisma/prisma.service';
import { decryptPayload } from '../../utils/decrypt';
import { MCPClientService } from '@modules/mcp-tool/mcp-client.service';
import {
  MCP_SERVER_PUBLIC_SELECT,
  MCP_SERVER_WITH_TOOLS_SELECT,
  McpServerResponse,
  McpServerValidationResult,
  McpServerWithToolsResponse,
  McpToolWithWorkspaceState,
  SyncToolsResponse,
} from './mcp-server.interface';

@Injectable()
export class McpServerService {
  private readonly logger = new Logger(McpServerService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mcpClient: MCPClientService,
  ) {}

  /**
   * Decrypt authentication values if they are encrypted
   * If decryption fails or PRIVATE_KEY is not set, returns original authentication
   * @param authentication Authentication object (may contain encrypted values)
   * @returns Decrypted authentication object
   */
  private decryptAuthentication(authentication: Record<string, string>): Record<string, string> {
    if (!authentication || Object.keys(authentication).length === 0) {
      return authentication;
    }

    try {
      const privateKey = process.env.PRIVATE_KEY;
      if (!privateKey) {
        // If no private key, assume authentication is not encrypted
        return authentication;
      }

      const decryptedAuth: Record<string, string> = {};
      for (const [key, value] of Object.entries(authentication)) {
        try {
          decryptedAuth[key] = decryptPayload(privateKey, value);
        } catch {
          // If decryption fails for this value, keep original (might not be encrypted)
          decryptedAuth[key] = value;
        }
      }

      return decryptedAuth;
    } catch (error) {
      // If decryption fails completely, return original authentication
      this.logger.warn(
        `Failed to decrypt authentication: ${error instanceof Error ? error.message : 'unknown error'}. Using original values.`,
      );
      return authentication;
    }
  }

  /**
   * Validate MCP server by attempting to list tools
   * This ensures the server is accessible and working before saving to DB
   * This method can be overridden or replaced with different validation logic
   * Returns a result object instead of throwing to keep validation logic separate from error handling
   * @param url MCP server URL
   * @param authentication Authentication credentials
   * @returns Validation result with valid flag and optional error message
   */
  async validateMcpServer(
    url: string,
    authentication: Record<string, string>,
  ): Promise<McpServerValidationResult> {
    try {
      // Validate URL format
      try {
        new URL(url);
      } catch {
        return { valid: false, error: 'Invalid URL format' };
      }

      // Decrypt authentication values before using them
      const decryptedAuth = this.decryptAuthentication(authentication);

      // Use fetchMCPTools with decrypted authentication
      // fetchMCPTools returns { tools: [], sessionId: null } on error
      // So if sessionId is null, it means connection failed
      const { tools, sessionId } = await this.mcpClient.fetchMCPTools({
        serverUrl: url,
        headers: decryptedAuth,
      });

      // If sessionId is null, it means there was an error (fetchMCPTools caught it)
      if (sessionId === null) {
        return {
          valid: false,
          error:
            'Failed to connect to MCP server or initialize session. Please check the URL and authentication.',
        };
      }

      // Server is valid if we got a sessionId (connection successful)
      // Even if no tools are returned, the server is working
      this.logger.log(`MCP Server validation successful: ${url} (found ${tools.length} tools)`);

      return { valid: true };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'unknown error';
      this.logger.error(`MCP Server validation failed for ${url}: ${errorMessage}`);

      return {
        valid: false,
        error: `Failed to connect to MCP server or list tools: ${errorMessage}`,
      };
    }
  }

  async createMcpServer(
    name: string,
    url: string,
    authentication: Record<string, string>,
    sectorName: string,
  ): Promise<McpServerWithToolsResponse> {
    const mcpServer = await this.prisma.mcpServer.findUnique({
      where: { url },
    });
    if (mcpServer) {
      throw new HttpException('MCP Server with this URL already exists', HttpStatus.BAD_REQUEST);
    }

    // Validate MCP server BEFORE creating in DB
    // Only create if server is accessible and working
    const validation = await this.validateMcpServer(url, authentication);
    if (!validation.valid) {
      throw new HttpException(
        `MCP Server validation failed: ${validation.error}. Please check the URL and ensure the server is accessible and working.`,
        HttpStatus.BAD_REQUEST,
      );
    }

    // Server is valid, create it in the database
    const createdServer = await this.prisma.mcpServer.create({
      data: {
        name,
        url,
        sectorName,
        authentication,
      },
    });

    // Sync tools from the validated server
    // This should always succeed since we validated above
    try {
      await this.syncToolsFromServer(createdServer.id, url, authentication);
    } catch (error) {
      // This should rarely happen since we validated, but log it anyway
      this.logger.error(
        `MCP Server created but failed to sync tools: ${error instanceof Error ? error.message : 'unknown error'}. This is unexpected since validation passed.`,
      );
      // Don't throw - server is created, tools can be synced manually later
    }

    // Fetch the server with tools populated from the relation
    const serverWithTools = await this.prisma.mcpServer.findUnique({
      where: { id: createdServer.id },
      select: MCP_SERVER_WITH_TOOLS_SELECT,
    });

    if (!serverWithTools) {
      throw new HttpException(
        'Failed to retrieve created server',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }

    this.logger.log(
      `MCP Server created and tools synced successfully: ${name} (${sectorName}) - ${serverWithTools.mcpTools.length} tools synced`,
    );

    return serverWithTools;
  }

  /**
   * Sync tools from MCP server to database (by server ID)
   * Fetches server details, decrypts authentication, and syncs tools
   */
  async syncServerTools(serverId: string): Promise<SyncToolsResponse> {
    const server = await this.prisma.mcpServer.findUnique({
      where: { id: serverId },
    });

    if (!server) {
      throw new HttpException('MCP Server not found', HttpStatus.NOT_FOUND);
    }

    // Decrypt authentication before using it
    const authentication = this.decryptAuthentication(
      (server.authentication as Record<string, string>) || {},
    );

    return this.syncToolsFromServer(serverId, server.url, authentication);
  }

  /**
   * Sync tools from MCP server to database
   * Fetches tools from the MCP server and saves them to the McpTool table
   */
  async syncToolsFromServer(
    serverId: string,
    serverUrl: string,
    authentication: Record<string, string>,
  ): Promise<SyncToolsResponse> {
    try {
      // Decrypt authentication before using it
      const decryptedAuth = this.decryptAuthentication(authentication);

      // Fetch tools from MCP server
      const tools = await this.mcpClient.listMCPTools({
        serverUrl,
        headers: decryptedAuth,
      });

      if (tools.length === 0) {
        this.logger.log(`No tools found on MCP server: ${serverId}`);
        return { synced: 0, created: 0, updated: 0, errors: 0, tools: [] };
      }

      let synced = 0;
      let created = 0;
      let updated = 0;
      let errors = 0;
      const syncedTools: McpTool[] = [];

      // Save each tool to database
      for (const tool of tools) {
        try {
          // Check if tool already exists using findFirst (since composite unique key)
          const existingTool = await this.prisma.mcpTool.findFirst({
            where: {
              name: tool.name,
              mcpServerId: serverId,
            },
          });

          let savedTool: McpTool;
          if (existingTool) {
            savedTool = await this.prisma.mcpTool.update({
              where: { id: existingTool.id },
              data: {
                description: tool.description || null,
                updatedAt: new Date(),
              },
            });
            updated++;
          } else {
            savedTool = await this.prisma.mcpTool.create({
              data: {
                mcpServerId: serverId,
                name: tool.name,
                description: tool.description || null,
                isActive: true,
              },
            });
            created++;
          }
          syncedTools.push(savedTool);
          synced++;
        } catch (error) {
          errors++;
          this.logger.error(
            `Failed to save tool ${tool.name} for server ${serverId}: ${error instanceof Error ? error.message : 'unknown error'}`,
          );
        }
      }

      this.logger.log(
        `Tools synced for server ${serverId}: ${synced} synced (${created} created, ${updated} updated), ${errors} errors`,
      );

      return { synced, created, updated, errors, tools: syncedTools };
    } catch (error) {
      this.logger.error(
        `Failed to sync tools from MCP server ${serverId}: ${error instanceof Error ? error.message : 'unknown error'}`,
      );
      throw error;
    }
  }

  async listMcpServers(): Promise<McpServerResponse[]> {
    return this.prisma.mcpServer.findMany({
      select: MCP_SERVER_WITH_TOOLS_SELECT,
      orderBy: { createdAt: 'asc' },
    });
  }

  async getMcpServerById(id: string): Promise<McpServerResponse> {
    const mcpServer = await this.prisma.mcpServer.findUnique({
      where: { id },
      select: MCP_SERVER_WITH_TOOLS_SELECT,
    });

    if (!mcpServer) {
      throw new HttpException('MCP Server not found', HttpStatus.NOT_FOUND);
    }

    return mcpServer;
  }

  async getMcpServerBySectorName(sectorName: string): Promise<McpServerWithToolsResponse[] | null> {
    return this.prisma.mcpServer.findMany({
      where: { sectorName },
      select: MCP_SERVER_WITH_TOOLS_SELECT,
    });
  }

  async getMcpServerByWorkspaceId(
    workspaceId: string,
  ): Promise<McpToolWithWorkspaceState[] | null> {
    const workspace = await this.prisma.workspace.findUnique({
      where: { id: workspaceId },
    });
    if (!workspace) {
      throw new HttpException('Workspace not found', HttpStatus.NOT_FOUND);
    }

    if (!workspace.sector) {
      throw new HttpException('Workspace does not have a sector assigned', HttpStatus.BAD_REQUEST);
    }
    const servers = await this.prisma.mcpServer.findMany({
      where: { sectorName: workspace.sector ?? '', isActive: true },
      include: {
        mcpTools: {
          where: { isActive: true },
          include: {
            workspaceTools: {
              where: {
                workspaceId,
              },
              select: {
                id: true,
              },
            },
          },
        },
      },
    });

    return servers.map((server) => ({
      ...server,
      mcpTools: server.mcpTools.map((tool) => ({
        ...tool,
        enabled: tool.workspaceTools.length === 0,
      })),
    }));
  }

  async updateMcpServer(
    id: string,
    data: Prisma.McpServerUpdateInput,
  ): Promise<McpServerResponse | McpServerWithToolsResponse> {
    const mcpServer = await this.prisma.mcpServer.findUnique({
      where: { id },
    });
    if (!mcpServer) {
      throw new HttpException('MCP Server not found', HttpStatus.NOT_FOUND);
    }

    // Validate authentication and URL if it's being updated
    if (data.authentication !== undefined || data.url !== undefined) {
      // Use new values if provided, otherwise use existing values
      const urlToValidate = (data.url as string) || mcpServer.url;
      const authToValidateRaw =
        (data.authentication as Record<string, string>) ||
        (mcpServer.authentication as Record<string, string>) ||
        {};

      // Decrypt authentication before validation (might be encrypted from DB)
      const authToValidate = this.decryptAuthentication(authToValidateRaw);

      // Validate MCP server with new/updated credentials
      const validation = await this.validateMcpServer(urlToValidate, authToValidate);
      if (!validation.valid) {
        throw new HttpException(
          `MCP Server validation failed: ${validation.error}. Please check the URL and authentication credentials.`,
          HttpStatus.BAD_REQUEST,
        );
      }
    }

    // Check if isActive is being set in the payload
    if (data.isActive !== undefined) {
      // Use transaction to update server and all associated tools automically
      return this.prisma.$transaction(async (tx) => {
        await tx.mcpTool.updateMany({
          where: { mcpServerId: id },
          data: { isActive: data.isActive },
        });

        const updatedServer = await tx.mcpServer.update({
          where: { id },
          data,
          select: MCP_SERVER_WITH_TOOLS_SELECT,
        });

        this.logger.log(
          `MCP Server ${id} ${data.isActive ? 'activated' : 'deactivated'} along with all associated tools`,
        );

        return updatedServer;
      });
    }
    // Normal update when isActive is not being changed
    return this.prisma.mcpServer.update({
      where: { id },
      data,
      select: MCP_SERVER_PUBLIC_SELECT,
    });
  }

  async deleteMcpServer(id: string): Promise<McpServerResponse> {
    const mcpServer = await this.prisma.mcpServer.findUnique({
      where: { id },
    });
    if (!mcpServer) {
      throw new HttpException('MCP Server not found', HttpStatus.NOT_FOUND);
    }
    return this.prisma.mcpServer.delete({
      where: { id },
      select: MCP_SERVER_PUBLIC_SELECT,
    });
  }

  /**
   * Update tool
   * @param serverId MCP Server ID
   * @param toolId Tool ID
   * @param data Update data
   * @returns Updated tool
   */
  async updateMcpTool(
    serverId: string,
    toolId: string,
    data: Prisma.McpToolUpdateInput,
  ): Promise<McpTool> {
    // Verify server exists
    const server = await this.prisma.mcpServer.findUnique({
      where: { id: serverId },
    });
    if (!server) {
      throw new HttpException('MCP Server not found', HttpStatus.NOT_FOUND);
    }

    // Verify tool exists and belongs to the server
    const tool = await this.prisma.mcpTool.findFirst({
      where: {
        id: toolId,
        mcpServerId: serverId,
      },
    });

    if (!tool) {
      throw new HttpException(
        'MCP Tool not found or does not belong to this server',
        HttpStatus.NOT_FOUND,
      );
    }

    // Update the tool
    return this.prisma.mcpTool.update({
      where: { id: toolId },
      data,
    });
  }
}
