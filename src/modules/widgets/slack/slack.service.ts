import { Injectable } from '@nestjs/common';
import { SlackOAuthService } from './slack-oauth.service';
import { SlackAdminService } from './slack-admin.service';
import { SlackEventsService } from './slack-events.service';
import {
  EventCallbackPayload,
  GetChannelsForWorkspaceResult,
  GetInstallUrlResult,
  GetWorkspacesResult,
  HandleOAuthCallbackResult,
  ToggleWorkspaceStatusResult,
} from './slack.interface';

/**
 * Main Slack service that orchestrates and delegates to specialized services
 */
@Injectable()
export class SlackService {
  constructor(
    private readonly oauthService: SlackOAuthService,
    private readonly adminService: SlackAdminService,
    private readonly eventsService: SlackEventsService,
  ) {}

  // ==================== OAuth Methods Start ====================

  /**
   * Generate the OAuth install URL
   * @param workspaceId - The workspace ID to associate with this installation
   */
  getInstallUrl(workspaceId?: string): GetInstallUrlResult {
    return this.oauthService.getInstallUrl(workspaceId);
  }

  /**
   * Handle OAuth callback - exchange code for tokens
   * @param code - OAuth authorization code
   * @param state - State parameter containing workspaceId
   */
  async handleOAuthCallback(code: string, state: string): Promise<HandleOAuthCallbackResult> {
    return this.oauthService.handleOAuthCallback(code, state);
  }

  /**
   * Resolve workspace slug by internal id (returns null if not found)
   */
  async getWorkspaceSlugById(workspaceId: string): Promise<string | null> {
    return this.adminService.getWorkspaceSlugById(workspaceId);
  }

  // ==================== OAuth Methods End ====================
  // ==================== Admin API Methods Start ====================
  /**
   * Get all installed workspaces
   */
  async getWorkspaces(): Promise<GetWorkspacesResult> {
    return this.adminService.getWorkspaces();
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
    return this.adminService.getWorkspaceByInternalIdOrSlug(identifier);
  }

  /**
   * Toggle Slack workspace status (active/inactive)
   * @param workspaceId - Workspace UUID
   */
  async toggleWorkspaceStatus(workspaceId: string): Promise<ToggleWorkspaceStatusResult> {
    return this.adminService.toggleWorkspaceStatus(workspaceId);
  }

  /**
   * Get all channels for a workspace
   * @param workspaceId - Internal workspace UUID
   */
  async getChannelsForWorkspace(workspaceId: string): Promise<GetChannelsForWorkspaceResult> {
    return this.adminService.getChannelsForWorkspace(workspaceId);
  }

  /**
   * Install bot to a channel (join) for a specific workspace
   * @param workspaceId - Internal workspace UUID
   * @param channelId - Slack channel ID
   */
  async installChannel(workspaceId: string, channelId: string): Promise<void> {
    return this.adminService.installChannel(workspaceId, channelId);
  }

  /**
   * Uninstall bot from a channel (leave) for a specific workspace
   * @param workspaceId - Internal workspace UUID
   * @param channelId - Slack channel ID
   */
  async uninstallChannel(workspaceId: string, channelId: string): Promise<void> {
    return this.adminService.uninstallChannel(workspaceId, channelId);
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
    const clientId = this.oauthService.getClientId();
    const clientSecret = this.oauthService.getClientSecret();
    return this.adminService.uninstallWorkspace(workspaceId, clientId, clientSecret);
  }

  // ==================== Admin API Methods End ====================

  // ==================== Event Processing Methods Start ====================

  /**
   * Process incoming Slack event
   */
  async processEvent(body: EventCallbackPayload): Promise<void> {
    return this.eventsService.processEvent(body);
  }

  // ==================== Event Processing Methods End ====================
}
