import { Injectable, Logger } from '@nestjs/common';
import { WidgetService } from '@prisma-client';
import { PrismaService } from '@prisma/prisma.service';
import { WebClient } from '@slack/web-api';
import { WidgetsService } from '../widgets.service';
import { GetInstallUrlResult, HandleOAuthCallbackResult } from './slack.interface';

/**
 * Service for handling Slack OAuth operations
 */
@Injectable()
export class SlackOAuthService {
  private readonly logger = new Logger(SlackOAuthService.name);
  private readonly clientId: string;
  private readonly clientSecret: string;
  private readonly redirectUri: string;
  private readonly scopes: string[];

  constructor(
    private readonly widgetsService: WidgetsService,
    private readonly prisma: PrismaService,
  ) {
    this.clientId = process.env.SLACK_CLIENT_ID!;
    this.clientSecret = process.env.SLACK_CLIENT_SECRET!;
    this.redirectUri = process.env.SLACK_REDIRECT_URI!;
    this.scopes = process.env.SLACK_SCOPES!.split(',').map((s) => s.trim());

    if (!this.clientId || !this.clientSecret) {
      this.logger.warn('SLACK_CLIENT_ID or SLACK_CLIENT_SECRET not set. OAuth will not work.');
    }
  }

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

  getClientId(): string {
    return this.clientId;
  }

  getClientSecret(): string {
    return this.clientSecret;
  }
}
