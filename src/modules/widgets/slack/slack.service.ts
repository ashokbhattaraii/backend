import { RAGService } from '@modules/rag/rag.service';
import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { WidgetService } from '@prisma-client';
import { PrismaService } from '@prisma/prisma.service';
import { GenericMessageEvent } from '@slack/types';
import { WebClient } from '@slack/web-api';
import { WidgetsService } from '../widgets.service';
import {
  EventCallbackPayload,
  FindWidgetByTeamIdResult,
  GetAllChannelsResult,
  GetChannelInfoResult,
  GetChannelsForWorkspaceResult,
  GetInstallUrlResult,
  GetPublicChannelsResult,
  GetWorkspacesResult,
  HandleOAuthCallbackResult,
  SendMessageResult,
  ToggleWorkspaceStatusResult,
  UpdateMessageResult,
} from './slack.interface';

@Injectable()
export class SlackService {
  private readonly logger = new Logger(SlackService.name);
  private readonly clientId: string;
  private readonly clientSecret: string;
  private readonly redirectUri: string;
  private readonly scopes: string[];

  constructor(
    private readonly widgetsService: WidgetsService,
    private readonly prisma: PrismaService,
    private readonly ragService: RAGService,
  ) {
    this.clientId = process.env.SLACK_CLIENT_ID!;
    this.clientSecret = process.env.SLACK_CLIENT_SECRET!;
    this.redirectUri = process.env.SLACK_REDIRECT_URI!;
    this.scopes = process.env.SLACK_SCOPES!.split(',').map((s) => s.trim());

    if (!this.clientId || !this.clientSecret) {
      this.logger.warn('SLACK_CLIENT_ID or SLACK_CLIENT_SECRET not set. OAuth will not work.');
    }
  }

  private getClient(botToken: string): WebClient {
    return new WebClient(botToken);
  }

  // ==================== OAuth Methods Start ====================

  /**
   * Generate the OAuth install URL
   * @param workspaceId - The workspace ID to associate with this installation
   */
  getInstallUrl(workspaceId?: string): GetInstallUrlResult {
    // Validate required configuration
    if (!this.clientId) {
      throw new Error('SLACK_CLIENT_ID is not configured');
    }
    if (!this.redirectUri) {
      throw new Error('SLACK_REDIRECT_URI is not configured');
    }
    if (this.scopes.length === 0) {
      throw new Error('No OAuth scopes configured');
    }

    // State parameter should contain workspaceId for callback
    // Format: workspaceId or random string if no workspaceId provided
    const state = workspaceId || `${Math.random().toString(36).substring(2, 15)}`;

    const params = new URLSearchParams({
      client_id: this.clientId,
      scope: this.scopes.join(','),
      redirect_uri: this.redirectUri,
      state: state,
    });

    const url = `https://slack.com/oauth/v2/authorize?${params.toString()}`;
    this.logger.log(
      `Generated OAuth URL for installation with state: ${state}${workspaceId ? ` (workspace: ${workspaceId})` : ''}`,
    );

    return url;
  }

  /**
   * Handle OAuth callback - exchange code for tokens
   * @param code - OAuth authorization code
   * @param state - State parameter containing workspaceId
   */
  async handleOAuthCallback(code: string, state: string): Promise<HandleOAuthCallbackResult> {
    try {
      const client = new WebClient();

      // Exchange code for access token
      const data = await client.oauth.v2.access({
        client_id: this.clientId,
        client_secret: this.clientSecret,
        code: code,
        redirect_uri: this.redirectUri,
      });

      if (!data.ok || !data.team || !data.team.id || !data.access_token) {
        throw new Error(data.error || 'OAuth token exchange failed');
      }

      const teamId = data.team.id;
      const workspaceId = state;

      let workspaceSlug: string = workspaceId;
      if (workspaceId) {
        try {
          const workspace = await this.prisma.workspace.findUnique({
            where: { id: workspaceId },
            select: { slug: true },
          });
          if (workspace?.slug) {
            workspaceSlug = workspace.slug;
          } else {
            this.logger.warn(`Workspace not found or missing slug for ID: ${workspaceId}`);
          }
        } catch (error) {
          this.logger.error(
            `Failed to fetch workspace slug for ${workspaceId}: ${error instanceof Error ? error.message : 'unknown error'}`,
          );
          // Continue with workspaceId as fallback
        }
      }

      // Store all team and bot token info in credentials
      const credentials = {
        teamId: teamId,
        teamName: data.team.name,
        botToken: data.access_token,
        botUserId: data.bot_user_id,
        userToken: data.authed_user?.access_token,
        userId: data.authed_user?.id,
        installedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      if (workspaceId) {
        try {
          await this.widgetsService.upsertWidget(
            workspaceId,
            WidgetService.slack,
            credentials,
            true, // status: active
          );
          this.logger.log(
            `Widget saved to database for workspace: ${workspaceId} (slug: ${workspaceSlug}), team: ${teamId}`,
          );
        } catch (dbError) {
          this.logger.error(
            `Failed to save widget to database: ${dbError instanceof Error ? dbError.message : 'unknown error'}`,
          );
          throw dbError; // Re-throw to fail the OAuth callback if DB save fails
        }
      }

      this.logger.log(
        `OAuth installation completed for Slack Workspace: ${teamId}. Use admin dashboard to manage channels.`,
      );

      return {
        teamId: teamId,
        teamName: data.team.name,
        workspaceId: workspaceId || state,
        workspaceSlug: workspaceSlug,
      };
    } catch (error: unknown) {
      const err = error as Error;
      this.logger.error(`OAuth callback failed: ${err.message || 'unknown error'}`, err.stack);
      throw error;
    }
  }

  // ==================== OAuth Methods End ====================

  // ==================== Admin API Methods Start ====================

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

    const allChannels = await this.getAllChannels(credentials.botToken);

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
    await this.joinChannel(credentials.botToken, channelId);

    // Send welcome message after joining
    try {
      await this.sendMessage(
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
      await this.sendMessage(credentials.botToken, channelId, `👋 ${botName} has left the channel`);
      this.logger.log(`Goodbye message sent to channel ${channelId} before leaving`);
    } catch (error) {
      // Log but don't fail - continue with leaving even if message fails
      this.logger.warn(
        `Failed to send goodbye message to channel ${channelId}: ${error instanceof Error ? error.message : 'unknown error'}`,
      );
    }

    // Leave channel in Slack
    await this.leaveChannel(credentials.botToken, channelId);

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
   */
  async uninstallWorkspace(workspaceId: string): Promise<void> {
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
            await this.sendMessage(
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
          await this.leaveChannel(credentials.botToken, channelId);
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
    if (credentials?.botToken && this.clientId && this.clientSecret) {
      try {
        const client = this.getClient(credentials.botToken);
        // Use apps.uninstall to completely remove the app from the workspace
        const result = await client.apps.uninstall({
          client_id: this.clientId,
          client_secret: this.clientSecret,
        });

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
            await client.auth.revoke();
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
          const client = this.getClient(credentials.botToken);
          await client.auth.revoke();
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
          const client = this.getClient(credentials.botToken);
          await client.auth.revoke();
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

  // ==================== Admin API Methods End ====================

  // ==================== Event Processing Methods Start ====================

  /**
   * Process incoming Slack event
   */
  async processEvent(body: EventCallbackPayload): Promise<void> {
    const event = body.event;
    const teamId = body.team_id;

    this.logger.log(`Event received - teamId: ${teamId}, eventType: ${event?.type}`);

    if (!teamId) {
      this.logger.warn('Event missing team_id');
      return;
    }

    if (!event) {
      this.logger.warn('Event missing event data');
      return;
    }

    const widget = await this.findWidgetByTeamId(teamId);
    if (!widget) {
      this.logger.warn(`No widget found for team: ${teamId}`);
      return;
    }

    const credentials = widget.credentials as { botToken?: string } | null;

    if (!credentials?.botToken) {
      this.logger.warn(
        `No bot token found for team: ${teamId}. Credentials: ${JSON.stringify(credentials)}`,
      );
      return;
    }

    // Handle message events
    if (event.type === 'message') {
      await this.handleMessageEvent(event, credentials.botToken, teamId, widget.workspaceId);
    } else {
      this.logger.log(`Ignoring event type: ${String(event.type)} for team: ${teamId}`);
    }
  }

  /**
   * Handle message events
   */
  private async handleMessageEvent(
    event: GenericMessageEvent,
    botToken: string,
    teamId: string,
    workspaceId: string,
  ): Promise<void> {
    if (!event) return;

    // Skip bot messages and messages from bots
    if ('bot_id' in event && event.bot_id) {
      return;
    }
    if ('subtype' in event && event.subtype === 'bot_message') {
      return;
    }

    // Skip if no text or channel (type guard to ensure we have a message with text)
    if (!('text' in event) || !event.text || !('channel' in event) || !event.channel) {
      return;
    }

    const channelId = event.channel;
    const messageText = event.text;
    const messageTs = 'ts' in event ? event.ts : undefined;
    const threadTs = 'thread_ts' in event ? event.thread_ts : undefined;

    this.logger.log(
      `Received message in channel ${channelId} (team: ${teamId}): ${messageText.substring(0, 50)}...`,
    );

    // Get workspace to fetch bot name
    const workspace = await this.prisma.workspace.findUnique({
      where: { id: workspaceId },
      select: { botName: true },
    });
    const botName = workspace?.botName || 'Bot';

    // Always reply in thread
    // If message is already in a thread, use that thread_ts
    // If message is not in a thread, create a new thread using message's ts
    const replyThreadTs = threadTs || messageTs;

    const client = new WebClient(botToken);

    try {
      // Send "thinking" placeholder in thread
      let thinkingTs: string | undefined;
      try {
        const thinkingResponse = await client.chat.postMessage({
          channel: channelId,
          text: `🤔 ${botName} is thinking...`,
          thread_ts: replyThreadTs,
        });

        if (!thinkingResponse.ok) {
          throw new Error(thinkingResponse.error || 'Failed to send thinking message');
        }

        thinkingTs = thinkingResponse.ts || replyThreadTs;
      } catch (error) {
        const err = error as Error;
        this.logger.error(`Failed to send thinking message: ${err.message || 'unknown'}`);
        thinkingTs = replyThreadTs;
      }

      // Get AI-generated response using RAG
      let replyText: string;
      try {
        const ragResponse = await this.ragService.queryWithRAG(workspaceId, messageText, {
          maxSources: 1,
          includeMetadata: false,
        });
        replyText = ragResponse.answer;
      } catch (ragError: unknown) {
        const err = ragError as Error;
        this.logger.error(
          `RAG query failed for workspace ${workspaceId}: ${err.message || 'unknown error'}`,
          err.stack,
        );
        replyText = `⚠️ Sorry, I encountered an error while processing your request. Please try again later.`;
      }

      // Update the placeholder message with the final reply
      const safeThinkingTs = thinkingTs || replyThreadTs || messageTs;
      if (!safeThinkingTs) {
        this.logger.warn(
          'No valid timestamp found to update the thinking message; sending a new message instead.',
        );
        try {
          const fallbackResponse = await client.chat.postMessage({
            channel: channelId,
            text: replyText,
            thread_ts: replyThreadTs,
          });

          if (fallbackResponse.ok) {
            this.logger.log(
              `Replied to message in channel ${channelId} (thread: ${threadTs ? 'existing' : 'new'})`,
            );
          } else {
            this.logger.error(`Failed to send reply: ${fallbackResponse.error}`);
          }
        } catch (error) {
          const err = error as Error;
          this.logger.error(`Failed to send reply: ${err.message || 'unknown'}`);
        }
        return;
      }

      // Update the thinking message with the final reply
      try {
        const updateResponse = await client.chat.update({
          channel: channelId,
          ts: safeThinkingTs,
          text: replyText,
        });

        if (updateResponse.ok) {
          this.logger.log(
            `Replied to message in channel ${channelId} (thread: ${threadTs ? 'existing' : 'new'})`,
          );
        } else {
          this.logger.error(`Failed to update message: ${updateResponse.error}`);
        }
      } catch (error) {
        const err = error as Error;
        this.logger.error(`Failed to update message: ${err.message || 'unknown error'}`);
      }
    } catch (error: unknown) {
      if (error instanceof Error) {
        this.logger.error(`Error handling message event: ${error.message}`, error.stack);
      } else {
        this.logger.error('Error handling message event (non-Error type)');
      }
    }
  }

  // ==================== Event Processing Methods End ====================

  // ==================== Slack API Methods Start ====================

  /**
   * Get list of public channels
   * Handles pagination to fetch all channels
   */
  async getPublicChannels(botToken: string): Promise<GetPublicChannelsResult> {
    const client = this.getClient(botToken);
    const allChannels: Channel[] = [];
    let cursor: string | undefined = undefined;
    let pageCount = 0;

    try {
      do {
        pageCount++;

        const response = await client.conversations.list({
          types: 'public_channel',
          exclude_archived: true,
          limit: 200, // Maximum recommended by Slack
          cursor: cursor, // Use cursor for pagination
        });

        if (!response.ok) {
          throw new Error(response.error || 'Failed to fetch channels');
        }

        // Add channels from this page
        if (response.channels && Array.isArray(response.channels)) {
          allChannels.push(...(response.channels as Channel[]));
        }

        // Get next cursor from response_metadata
        cursor = response.response_metadata?.next_cursor;

        // If cursor is empty string, we're done
        if (!cursor || cursor === '') {
          break;
        }
      } while (cursor);

      this.logger.log(
        `Total public channels fetched: ${allChannels.length} across ${pageCount} page(s)`,
      );
      return response.channels;
    } catch (error: unknown) {
      const err = error as Error;
      this.logger.error(
        `Failed to get public channels: ${err.message || 'unknown error'}`,
        err.stack,
      );
      throw error;
    }
  }

  /**
   * Get all channels (public and private)
   * Handles pagination to fetch all channels
   */
  async getAllChannels(botToken: string): Promise<GetAllChannelsResult> {
    const client = this.getClient(botToken);
    const allChannels: Channel[] = [];
    let cursor: string | undefined = undefined;
    let pageCount = 0;

    try {
      do {
        pageCount++;

        const response = await client.conversations.list({
          types: 'public_channel,private_channel',
          exclude_archived: true,
          limit: 200, // Maximum recommended by Slack
          cursor: cursor, // Use cursor for pagination
        });

        if (!response.ok) {
          throw new Error(response.error || 'Failed to fetch channels');
        }

        // Add channels from this page
        if (response.channels && Array.isArray(response.channels)) {
          allChannels.push(...(response.channels as Channel[]));
        }

        // Get next cursor from response_metadata
        cursor = response.response_metadata?.next_cursor;

        // If cursor is empty string, we're done
        if (!cursor || cursor === '') {
          break;
        }
      } while (cursor);

      this.logger.log(`Total channels fetched: ${allChannels.length} across ${pageCount} page(s)`);

      // Debug: Log channel names (first 10)
      if (allChannels.length > 0) {
        this.logger.debug(
          `Channel names (first 10): ${allChannels
            .map((c) => c.name)
            .slice(0, 10)
            .join(', ')}${allChannels.length > 10 ? '...' : ''}`,
        );
      }
      return response.channels;
    } catch (error: unknown) {
      const err = error as Error;
      this.logger.error(`Failed to get all channels: ${err.message || 'unknown error'}`, err.stack);
      throw error;
    }
  }

  /**
   * Join a channel
   */
  async joinChannel(botToken: string, channelId: string): Promise<void> {
    const client = this.getClient(botToken);
    try {
      const response = await client.conversations.join({ channel: channelId });

      if (!response.ok) {
        if (response.error === 'already_in_channel') {
          this.logger.log(`Already a member of channel: ${channelId}`);
          return;
        }
        throw new Error(response.error || 'Failed to join channel');
      }
    } catch (error: unknown) {
      const err = error as Error;
      this.logger.error(`Failed to join channel ${channelId}: ${err.message || 'unknown error'}`);
      throw error;
    }
  }

  /**
   * Leave a channel
   */
  async leaveChannel(botToken: string, channelId: string): Promise<void> {
    const client = this.getClient(botToken);
    try {
      const response = await client.conversations.leave({ channel: channelId });

      if (!response.ok) {
        throw new Error(response.error || 'Failed to leave channel');
      }
    } catch (error: unknown) {
      const err = error as Error;
      this.logger.error(`Failed to leave channel ${channelId}: ${err.message || 'unknown error'}`);
      throw error;
    }
  }

  /**
   * Send a message to a channel
   */
  async sendMessage(
    botToken: string,
    channelId: string,
    text: string,
    threadTs?: string,
  ): Promise<SendMessageResult> {
    const client = this.getClient(botToken);

    try {
      const response = await client.chat.postMessage({
        channel: channelId,
        text,
        thread_ts: threadTs,
      });

      if (!response.ok) {
        throw new Error(response.error || 'Failed to send message');
      }

      return {
        ok: true,
        ts: response.ts,
      };
    } catch (error: unknown) {
      const err = error as Error;
      this.logger.error(`Failed to send message: ${err.message || 'unknown'}`);
      return {
        ok: false,
        error: err.message || 'unknown error',
      };
    }
  }

  /**
   * Update an existing message (e.g., replace "thinking" placeholder)
   */
  async updateMessage(
    botToken: string,
    channelId: string,
    ts: string,
    text: string,
  ): Promise<UpdateMessageResult> {
    const client = this.getClient(botToken);
    try {
      const response = await client.chat.update({
        channel: channelId,
        ts,
        text,
      });

      if (!response.ok) {
        throw new Error(response.error || 'Failed to update message');
      }

      return {
        ok: true,
        ts: response.ts,
      };
    } catch (error: unknown) {
      const err = error as Error;
      this.logger.error(`Failed to update message: ${err.message || 'unknown'}`);
      return {
        ok: false,
        error: err.message || 'unknown error',
      };
    }
  }

  /**
   * Get channel info
   */
  async getChannelInfo(botToken: string, channelId: string): Promise<GetChannelInfoResult> {
    const client = this.getClient(botToken);
    try {
      const response = await client.conversations.info({ channel: channelId });

      if (!response.ok) {
        return null;
      }

      return response.channel;
    } catch (error: unknown) {
      const err = error as Error;
      this.logger.error(`Failed to get channel info: ${err.message || 'unknown error'}`);
      return null;
    }
  }

  // ==================== Slack API Methods End ====================

  private async findWidgetByTeamId(teamId: string): Promise<FindWidgetByTeamIdResult> {
    try {
      // Get all active Slack widgets and filter by teamId in credentials
      const widgets = await this.prisma.widget.findMany({
        where: {
          service: WidgetService.slack,
          status: true,
        },
      });

      // Filter by teamId in credentials
      const widget = widgets.find((w) => {
        const credentials = w.credentials as { teamId?: string } | null;
        return credentials?.teamId === teamId;
      });

      return widget || null;
    } catch (error) {
      this.logger.error(`Failed to find widget by teamId ${teamId}:`, error);
      return null;
    }
  }
}
