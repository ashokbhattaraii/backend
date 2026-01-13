import { HttpException, HttpStatus, Injectable, Logger } from '@nestjs/common';
import { Workspace } from '@prisma-client';
import { PrismaService } from '@prisma/prisma.service';
import { DisabledToolsResponse, ToggleResponse } from './workspace-mcptool.interfce';
import { decryptPayload } from '@utils/decrypt';

@Injectable()
export class WorkspaceMcpToolService {
  private readonly logger = new Logger(WorkspaceMcpToolService.name);

  constructor(private readonly prisma: PrismaService) {}

  private decryptAuthentication(
    authentication: Record<string, string> | null,
  ): Record<string, string> | null {
    if (!authentication || Object.keys(authentication).length === 0) {
      return null;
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
        } catch (decryptError: unknown) {
          // If decryption fails for this value, keep original (might not be encrypted)
          this.logger.debug(
            `Failed to decrypt key '${key}': ${decryptError instanceof Error ? decryptError.message : 'unknown'}. Using original value.`,
          );
          decryptedAuth[key] = value;
        }
      }
      return decryptedAuth;
    } catch (error: unknown) {
      // If decryption fails completely, return original authentication
      this.logger.warn(
        `Failed to decrypt authentication: ${error instanceof Error ? error.message : 'unknown error'}. Using original values.`,
      );
      return authentication;
    }
  }

  private async getWorkspaceOrThrow(workspaceId: string): Promise<Workspace> {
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
  ): Promise<ToggleResponse> {
    await this.getWorkspaceOrThrow(workspaceId);
    const disabledRecord = await this.prisma.workspaceMcpTool.findUnique({
      where: { workspaceId_mcpToolId: { workspaceId, mcpToolId: toolId } },
    });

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

  async _getDisabledToolsForWorkspace(workspaceId: string): Promise<DisabledToolsResponse[]> {
    const workspace = await this.getWorkspaceOrThrow(workspaceId);
    const servers = await this.prisma.mcpServer.findMany({
      where: {
        sectorName: workspace.sector ?? '',
        isActive: true,
      },
      include: {
        mcpTools: {
          include: {
            workspaceTools: {
              where: { workspaceId },
            },
          },
        },
      },
    });

    console.dir({ wsServers: servers }, { depth: null });

    return servers.map((server) => {
      const disabledToolNames = server.mcpTools
        .filter((tool) => {
          const isGloballyDisabled = !tool.isActive;
          const isWorkspaceDisabled = tool.workspaceTools.some((wt) => !wt.enabled);
          return isGloballyDisabled || isWorkspaceDisabled;
        })
        .map((tool) => tool.name);

      // Decrypt authentication
      const headers = this.decryptAuthentication(
        server.authentication as Record<string, string> | null,
      );

      return {
        name: server.name,
        url: server.url,
        headers,
        disabledTools: disabledToolNames,
      };
    });
  }

  async _getAllServersFromApplication(): Promise<DisabledToolsResponse[]> {
    const servers = await this.prisma.mcpServer.findMany({
      where: {
        isActive: true,
      },
      include: {
        mcpTools: true,
      },
    });

    console.dir({ appServers: servers }, { depth: null });

    return servers.map((server) => {
      const disabledToolNames = server.mcpTools
        .filter((tool) => !tool.isActive)
        .map((tool) => tool.name);

      // Decrypt authentication
      const headers = this.decryptAuthentication(
        server.authentication as Record<string, string> | null,
      );

      return {
        name: server.name,
        url: server.url,
        headers,
        disabledTools: disabledToolNames,
      };
    });
  }
}
