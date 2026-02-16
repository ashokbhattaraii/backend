import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { WidgetService } from '@prisma-client';
import { PrismaService } from '@prisma/prisma.service';
import { WidgetsService } from '../widgets.service';
import { SlackApiHelper } from './slack-api.helper';
import {
  GetChannelsForWorkspaceResult,
  GetWorkspacesResult,
  ToggleWorkspaceStatusResult,
} from './slack.interface';

/**
 * Service for handling Slack admin operations (workspace and channel management)
 */
@Injectable()
export class SlackAdminService {
  private readonly logger = new Logger(SlackAdminService.name);
  constructor(
    private readonly widgetsService: WidgetsService,
    private readonly prisma: PrismaService,
    private readonly slackApiHelper: SlackApiHelper,
  ) {}

  /**
   * Get all installed workspaces
   */
  async getWorkspaces(): Promise<GetWorkspacesResult> {
    const widgets = await this.widgetsService.getWidgetsByService(WidgetService.slack);
    return widgets.map((widget) => {
      const credentials = widget.credentials as {
        teamId?: string;
        teamName?: string;
        installedAt?: string;
      };
      return {
        teamId: credentials?.teamId || '',
        teamName: credentials?.teamName,
        installedAt: credentials?.installedAt || widget.createdAt.toISOString(),
      };
    });
  }

  /**
   * Get Slack workspace by internal workspace ID or slug
   * Automatically detects if identifier is a UUID or slug
   */
  async getWorkspaceByInternalIdOrSlug(identifier: string): Promise<{
    teamId: string;
    teamName?: string;
    installedAt: string;
    status: boolean;
  }> {
    if (!identifier) {
      throw new NotFoundException('Workspace identifier must be provided');
    }

    let internalWorkspaceId: string;

    // Detect if identifier is a UUID or slug
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

    if (uuidRegex.test(identifier)) {
      // It's a UUID (workspaceId)
      internalWorkspaceId = identifier;
    } else {
      // It's a slug - find the workspace by slug first
      const workspace = await this.prisma.workspace.findUnique({
        where: { slug: identifier },
      });
      if (!workspace) {
        throw new NotFoundException(`Workspace not found for identifier: ${identifier}`);
      }
      internalWorkspaceId = workspace.id;
    }

    // Get the widget for this workspace
    const widget = await this.widgetsService.getWidget(internalWorkspaceId, WidgetService.slack);

    if (!widget) {
      throw new NotFoundException(`Slack workspace not found for identifier: ${identifier}`);
    }

    const credentials = widget.credentials as {
      teamId?: string;
      teamName?: string;
      installedAt?: string;
    };

    if (!credentials?.teamId) {
      throw new NotFoundException('Slack workspace credentials not found or invalid');
    }

    return {
      teamId: credentials.teamId,
      teamName: credentials.teamName,
      installedAt: credentials.installedAt || widget.createdAt.toISOString(),
      status: widget.status,
    };
  }

  /**
   * Resolve workspace slug from internal workspace id. Returns null if not found.
   */
  async getWorkspaceSlugById(workspaceId: string): Promise<string | null> {
    if (!workspaceId) return null;
    try {
      const workspace = await this.prisma.workspace.findUnique({
        where: { id: workspaceId },
        select: { slug: true },
      });
      return workspace?.slug ?? null;
    } catch (error) {
      this.logger.warn(
        `Failed to lookup workspace slug for id ${workspaceId}: ${error instanceof Error ? error.message : 'unknown'}`,
      );
      return null;
    }
  }

  /**
   * Toggle Slack workspace status (active/inactive)
   * @param workspaceId - Workspace UUID
   */
  async toggleWorkspaceStatus(workspaceId: string): Promise<ToggleWorkspaceStatusResult> {
    if (!workspaceId) {
      throw new NotFoundException('Workspace ID must be provided');
    }

    // Get the widget for this workspace
    const widget = await this.widgetsService.getWidget(workspaceId, WidgetService.slack);

    if (!widget) {
      throw new NotFoundException(`Slack workspace not found for workspace ID: ${workspaceId}`);
    }

    // Toggle the status
    const newStatus = !widget.status;
    await this.widgetsService.updateWidgetStatus(workspaceId, WidgetService.slack, newStatus);

    this.logger.log(
      `Slack workspace status toggled for ${workspaceId}: ${widget.status} -> ${newStatus}`,
    );

    return {
      status: newStatus,
      message: newStatus
        ? 'Slack workspace has been activated'
        : 'Slack workspace has been deactivated',
    };
  }

  /**
   * Get all channels for a workspace
   * @param workspaceId - Internal workspace UUID
   */
  async getChannelsForWorkspace(workspaceId: string): Promise<GetChannelsForWorkspaceResult> {
    const widget = await this.widgetsService.getWidget(workspaceId, WidgetService.slack);
    if (!widget) {
      throw new NotFoundException(`Slack workspace not found for workspace ID: ${workspaceId}`);
    }

    const credentials = widget.credentials as { botToken?: string } | null;
    if (!credentials?.botToken) {
      throw new Error('Bot token not found');
    }

    const allChannels = await this.slackApiHelper.getAllChannels(credentials.botToken);

    if (!allChannels) {
      throw new Error('Failed to fetch channels');
    }

    // Get all channels that are already associated with other internal workspaces
    const otherWidgets = await this.prisma.widget.findMany({
      where: {
        service: WidgetService.slack,
        workspaceId: {
          not: workspaceId, // Exclude current workspace
        },
        status: true, // Only consider active widgets
      },
      select: {
        targets: true,
      },
    });

    // Collect all channel IDs that are already used by other workspaces
    const usedChannelIds = new Set<string>();
    otherWidgets.forEach((otherWidget) => {
      const targets = otherWidget.targets || [];
      targets.forEach((channelId: string) => {
        usedChannelIds.add(channelId);
      });
    });

    // Filter out channels that are already associated with other workspaces
    // But keep channels that are already in the current workspace's targets
    const currentTargets = widget.targets || [];
    const filteredChannels = allChannels.filter((channel) => {
      // Keep channel if it's already in current workspace's targets
      if (currentTargets.includes(channel?.id as string)) {
        return true;
      }
      // Exclude channel if it's used by another workspace
      return !usedChannelIds.has(channel?.id as string);
    });

    // Mark channels that are in the current workspace's targets array
    return filteredChannels.map((channel) => ({
      ...channel,
      is_member: currentTargets.includes(channel?.id as string) || channel?.is_member,
    }));
  }

  /**
   * Install bot to a channel (join) for a specific workspace
   * @param workspaceId - Internal workspace UUID
   * @param channelId - Slack channel ID
   */
  async installChannel(workspaceId: string, channelId: string): Promise<void> {
    const widget = await this.widgetsService.getWidget(workspaceId, WidgetService.slack);
    if (!widget) {
      throw new NotFoundException(`Slack workspace not found for workspace ID: ${workspaceId}`);
    }

    const credentials = widget.credentials as { botToken?: string } | null;
    if (!credentials?.botToken) {
      throw new Error('Bot token not found');
    }

    // Get workspace to fetch bot name
    const workspace = await this.prisma.workspace.findUnique({
      where: { id: workspaceId },
      select: { botName: true },
    });
    const botName = workspace?.botName || 'Bot';

    // Join channel in Slack
    await this.slackApiHelper.joinChannel(credentials.botToken, channelId);

    // Send welcome message after joining
    try {
      await this.slackApiHelper.sendMessage(
        credentials.botToken,
        channelId,
        `👋 ${botName} has joined the channel`,
      );
      this.logger.log(`Welcome message sent to channel ${channelId} after joining`);
    } catch (error) {
      // Log but don't fail - continue even if message fails
      this.logger.warn(
        `Failed to send welcome message to channel ${channelId}: ${error instanceof Error ? error.message : 'unknown error'}`,
      );
    }

    // Add channel to targets array in database
    await this.widgetsService.addTarget(workspaceId, WidgetService.slack, channelId);

    this.logger.log(
      `Channel ${channelId} installed for workspace ${workspaceId} and added to targets`,
    );
  }

  /**
   * Uninstall bot from a channel (leave) for a specific workspace
   * @param workspaceId - Internal workspace UUID
   * @param channelId - Slack channel ID
   */
  async uninstallChannel(workspaceId: string, channelId: string): Promise<void> {
    const widget = await this.widgetsService.getWidget(workspaceId, WidgetService.slack);
    if (!widget) {
      throw new NotFoundException(`Slack workspace not found for workspace ID: ${workspaceId}`);
    }

    const credentials = widget.credentials as { botToken?: string } | null;
    if (!credentials?.botToken) {
      throw new Error('Bot token not found');
    }

    // Get workspace to fetch bot name
    const workspace = await this.prisma.workspace.findUnique({
      where: { id: workspaceId },
      select: { botName: true },
    });
    const botName = workspace?.botName || 'Bot';

    // Send goodbye message before leaving
    try {
      await this.slackApiHelper.sendMessage(
        credentials.botToken,
        channelId,
        `👋 ${botName} has left the channel`,
      );
      this.logger.log(`Goodbye message sent to channel ${channelId} before leaving`);
    } catch (error) {
      // Log but don't fail - continue with leaving even if message fails
      this.logger.warn(
        `Failed to send goodbye message to channel ${channelId}: ${error instanceof Error ? error.message : 'unknown error'}`,
      );
    }

    // Leave channel in Slack
    await this.slackApiHelper.leaveChannel(credentials.botToken, channelId);

    // Remove channel from targets array in database
    await this.widgetsService.removeTarget(workspaceId, WidgetService.slack, channelId);

    this.logger.log(
      `Channel ${channelId} uninstalled for workspace ${workspaceId} and removed from targets`,
    );
  }

  /**
   * Completely uninstall the app from a Slack workspace
   * This will:
   * 1. Remove bot from all channels (send goodbye messages and leave)
   * 2. Uninstall the app from Slack workspace using apps.uninstall API (completely removes the app)
   * 3. Delete the widget from the database
   * @param workspaceId - Internal workspace UUID
   * @param clientId - Slack client ID
   * @param clientSecret - Slack client secret
   */
  async uninstallWorkspace(
    workspaceId: string,
    clientId: string,
    clientSecret: string,
  ): Promise<void> {
    const widget = await this.widgetsService.getWidget(workspaceId, WidgetService.slack);
    if (!widget) {
      throw new NotFoundException(`Slack workspace not found for workspace ID: ${workspaceId}`);
    }

    const credentials = widget.credentials as {
      teamId?: string;
      botToken?: string;
      userToken?: string;
    } | null;

    const teamId = credentials?.teamId || 'unknown';

    // Get workspace to fetch bot name for goodbye messages
    const workspace = await this.prisma.workspace.findUnique({
      where: { id: workspaceId },
      select: { botName: true },
    });
    const botName = workspace?.botName || 'Bot';

    // Step 1: Remove bot from all channels before uninstalling
    const targets = widget.targets || [];
    if (targets.length > 0 && credentials?.botToken) {
      this.logger.log(
        `Removing bot from ${targets.length} channel(s) before uninstalling workspace: ${workspaceId}`,
      );

      for (const channelId of targets) {
        try {
          // Send goodbye message before leaving
          try {
            await this.slackApiHelper.sendMessage(
              credentials.botToken,
              channelId,
              `${botName} is uninstalled from this slack workspace. Goodbye!`,
            );
            this.logger.log(`Goodbye message sent to channel ${channelId} before uninstall`);
          } catch (error) {
            // Log but don't fail - continue with leaving even if message fails
            this.logger.warn(
              `Failed to send goodbye message to channel ${channelId}: ${error instanceof Error ? error.message : 'unknown error'}`,
            );
          }

          // Leave channel
          await this.slackApiHelper.leaveChannel(credentials.botToken, channelId);
          this.logger.log(`Bot left channel ${channelId}`);
        } catch (error) {
          // Log but don't fail - continue with other channels and uninstall
          this.logger.warn(
            `Failed to leave channel ${channelId}: ${error instanceof Error ? error.message : 'unknown error'}`,
          );
        }
      }
    }

    // Step 2: Completely uninstall the app from Slack workspace
    // This removes the app entirely, not just revokes tokens
    if (credentials?.botToken && clientId && clientSecret) {
      try {
        const result = await this.slackApiHelper.uninstallApp(
          credentials.botToken,
          clientId,
          clientSecret,
        );

        if (result.ok) {
          this.logger.log(
            `App completely uninstalled from Slack workspace: ${workspaceId}, team: ${teamId}`,
          );
        } else {
          this.logger.warn(
            `Failed to uninstall app from Slack workspace ${workspaceId}, team ${teamId}: ${result.error || 'unknown error'}`,
          );
          // Fallback to token revocation if apps.uninstall fails
          this.logger.log(`Attempting token revocation as fallback for workspace ${workspaceId}`);
          try {
            await this.slackApiHelper.revokeToken(credentials.botToken);
            this.logger.log(
              `Tokens revoked as fallback for workspace: ${workspaceId}, team: ${teamId}`,
            );
          } catch (revokeError) {
            this.logger.warn(
              `Failed to revoke tokens as fallback: ${revokeError instanceof Error ? revokeError.message : 'unknown error'}`,
            );
          }
        }
      } catch (error) {
        // Log but don't fail - app might already be uninstalled or token invalid
        this.logger.warn(
          `Failed to uninstall app from Slack workspace ${workspaceId}, team ${teamId}: ${error instanceof Error ? error.message : 'unknown error'}`,
        );
        // Try fallback token revocation
        try {
          await this.slackApiHelper.revokeToken(credentials.botToken);
          this.logger.log(
            `Tokens revoked as fallback for workspace: ${workspaceId}, team: ${teamId}`,
          );
        } catch (revokeError) {
          this.logger.warn(
            `Failed to revoke tokens as fallback: ${revokeError instanceof Error ? revokeError.message : 'unknown error'}`,
          );
        }
      }
    } else {
      this.logger.warn(
        `Cannot uninstall app: missing botToken, clientId, or clientSecret for workspace ${workspaceId}`,
      );
      // If we have botToken but missing client credentials, try token revocation
      if (credentials?.botToken) {
        try {
          await this.slackApiHelper.revokeToken(credentials.botToken);
          this.logger.log(
            `Tokens revoked (apps.uninstall not available) for workspace: ${workspaceId}, team: ${teamId}`,
          );
        } catch (revokeError) {
          this.logger.warn(
            `Failed to revoke tokens: ${revokeError instanceof Error ? revokeError.message : 'unknown error'}`,
          );
        }
      }
    }

    // Delete the widget from database
    await this.widgetsService.deleteWidget(workspaceId, WidgetService.slack);
    this.logger.log(`Widget deleted from database for workspace: ${workspaceId}, team: ${teamId}`);
  }
}
