import { ParseUuidPipe } from '@common/pipes/parse-uuid.pipe';
import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import * as crypto from 'crypto';
import { FastifyReply, FastifyRequest } from 'fastify';
import { OAuthCallbackQueryDto, OAuthInstallQueryDto } from './dto';
import {
  ApiGetChannelsForWorkspace,
  ApiGetInstalledWorkspaces,
  ApiGetWorkspaceByInternalIdOrSlug,
  ApiInstallChannel,
  ApiInstallSlackOAuth,
  ApiOAuthCallback,
  ApiToggleWorkspaceStatus,
  ApiUninstallChannel,
  ApiUninstallWorkspace,
} from './slack.docs';
import type { SlackEventPayload } from './slack.interface';
import { SlackService } from './slack.service';

@ApiTags('Slack Widget')
@Controller('widgets/slack')
export class SlackController {
  constructor(private readonly slackService: SlackService) {}

  // ==================== OAuth Routes Start ====================

  /**
   * Get Slack OAuth installation URL
   * GET /oauth/install?workspaceId=xxx
   * Returns JSON with installUrl for frontend to handle redirect
   */
  @Get('oauth/install')
  @ApiInstallSlackOAuth()
  install(@Query() query: OAuthInstallQueryDto, @Res() reply: FastifyReply): void {
    try {
      const installUrl = this.slackService.getInstallUrl(query.workspaceId);

      // Validate URL before returning
      if (!installUrl || !installUrl.includes('slack.com')) {
        reply.code(500).send({
          error: 'OAuth configuration error',
          message:
            'Invalid OAuth URL generated. Please check your environment variables: SLACK_CLIENT_ID, SLACK_CLIENT_SECRET, SLACK_REDIRECT_URI',
        });
        return;
      }

      // Return JSON response for frontend to handle redirect (avoids CORS issues)
      reply.code(200).send({
        installUrl: installUrl,
      });
    } catch (error: unknown) {
      const err = error as Error;
      reply.code(500).send({
        error: 'Failed to generate OAuth URL',
        message: err.message || 'Unknown error',
      });
    }
  }

  /**
   * Handle Slack OAuth callback
   * GET /oauth/callback?code=xxx&state=xxx
   */
  @Get('oauth/callback')
  @ApiOAuthCallback()
  async callback(@Query() query: OAuthCallbackQueryDto, @Res() reply: FastifyReply): Promise<void> {
    if (query.error) {
      const frontend = process.env.FRONTEND_URL ?? '';

      let path = '/';
      if (query.state) {
        const slug = await this.slackService.getWorkspaceSlugById(query.state);
        path = `/admin/workspaces/${slug}/integrations/slack`;
      }

      const params = new URLSearchParams();
      params.set('error', query.error);
      if (query.error_description) {
        params.set('error_description', query.error_description);
      }

      const redirectUrl = `${frontend}${path}`;
      reply.code(302).redirect(redirectUrl);
      return;
    }

    if (!query.code) {
      reply.code(400).send({
        error: 'Missing authorization code',
      });
      return;
    }

    try {
      const result = await this.slackService.handleOAuthCallback(query.code, query.state ?? '');

      reply
        .code(302)
        .redirect(
          `${process.env.FRONTEND_URL}/admin/workspaces/${result.workspaceSlug}/integrations/slack?widgetWorkspaceId=${result.teamId}&workspaceId=${result.workspaceId}`,
        );
    } catch (error: unknown) {
      const err = error as Error;
      reply.code(500).send({
        error: 'Failed to complete OAuth flow',
        details: err.message || 'Unknown error',
      });
    }
  }

  // ==================== OAuth Routes End ====================

  // ==================== Events Route Start ====================

  /**
   * Handle Slack Events API
   * POST /events
   */
  @Post('events')
  handleEvents(
    @Req() req: FastifyRequest & { rawBody?: Buffer },
    @Res() reply: FastifyReply,
    @Headers('x-slack-signature') signature: string,
    @Headers('x-slack-request-timestamp') timestamp: string,
    @Headers('x-slack-retry-num') retryNum: string,
    @Headers('x-slack-retry-reason') retryReason: string,
    @Body() body: SlackEventPayload,
  ): void {
    // Handle URL verification challenge
    if (body.type === 'url_verification') {
      reply.code(200).send({ challenge: body.challenge });
      return;
    }

    // Ignore Slack retries to avoid duplicate responses
    if (retryNum) {
      console.log(`Ignoring Slack retry (num: ${retryNum}, reason: ${retryReason || 'unknown'})`);
      reply.header('X-Slack-No-Retry', '1').code(200).send({ ok: true });
      return;
    }

    // Verify raw body is present
    if (!req.rawBody) {
      reply.code(400).send({ error: 'Missing raw body for signature verification' });
      return;
    }

    // Verify Slack signature
    const signingSecret = process.env.SLACK_SIGNING_SECRET;
    if (signingSecret && signature && timestamp) {
      const rawBody = req.rawBody;
      const isValid = this.verifySlackSignature(signingSecret, signature, timestamp, rawBody);

      if (!isValid) {
        reply.code(401).send({ error: 'Invalid signature' });
        return;
      }
    }

    // CRITICAL: Respond to Slack immediately (within 3 seconds) or it will retry
    reply.code(200).send({ ok: true });

    this.slackService.processEvent(body).catch((error: unknown) => {
      const err = error as Error;
      console.error('Error processing event asynchronously:', err.message);
      // Log error but don't fail - we've already responded to Slack
    });
  }

  /**
   * Verify Slack request signature
   */
  private verifySlackSignature(
    signingSecret: string,
    signature: string,
    timestamp: string,
    rawBody: Buffer,
  ): boolean {
    if (!signature || !timestamp) {
      return false;
    }

    // Check timestamp to prevent replay attacks (5 minutes)
    const currentTime = Math.floor(Date.now() / 1000);
    if (Math.abs(currentTime - parseInt(timestamp)) > 300) {
      return false;
    }

    // Create signature base string
    const sigBaseString = `v0:${timestamp}:${rawBody.toString('utf-8')}`;

    // Create HMAC signature
    const hmac = crypto.createHmac('sha256', signingSecret);
    hmac.update(sigBaseString);
    const mySignature = `v0=${hmac.digest('hex')}`;

    // Compare signatures using timing-safe comparison
    return crypto.timingSafeEqual(Buffer.from(mySignature), Buffer.from(signature));
  }

  // ==================== Admin API Routes Start ====================

  /**
   * Get all installed workspaces
   * GET /workspaces
   */
  @Get('workspaces')
  @ApiGetInstalledWorkspaces()
  async getWorkspaces(@Res() reply: FastifyReply): Promise<void> {
    try {
      const workspaces = await this.slackService.getWorkspaces();
      reply.code(200).send(workspaces);
    } catch (error: unknown) {
      const err = error as Error;
      reply.code(500).send({
        error: 'Failed to fetch workspaces',
        message: err.message,
      });
    }
  }

  /**
   * Get Slack workspace by internal workspace ID or slug
   * GET /workspaces/:identifier
   * Automatically detects if identifier is a UUID (workspaceId) or slug
   */
  @Get('workspaces/:identifier')
  @ApiGetWorkspaceByInternalIdOrSlug()
  async getWorkspaceByInternalIdOrSlug(
    @Param('identifier') identifier: string,
    @Res() reply: FastifyReply,
  ): Promise<void> {
    try {
      const workspace = await this.slackService.getWorkspaceByInternalIdOrSlug(identifier);
      reply.code(200).send(workspace);
    } catch (error: unknown) {
      if (error instanceof NotFoundException) {
        reply.code(404).send({
          error: 'Not found',
          message: error.message,
        });
      } else {
        const err = error as Error;
        reply.code(500).send({
          error: 'Failed to fetch workspace',
          message: err.message || 'Unknown error',
        });
      }
    }
  }

  /**
   * Toggle Slack workspace status (active/inactive)
   * PATCH /workspaces/:workspaceId/toggle
   */
  @Patch('workspaces/:workspaceId/toggle')
  @ApiToggleWorkspaceStatus()
  async toggleWorkspaceStatus(
    @Param('workspaceId', ParseUuidPipe) workspaceId: string,
    @Res() reply: FastifyReply,
  ): Promise<void> {
    try {
      const result = await this.slackService.toggleWorkspaceStatus(workspaceId);
      reply.code(200).send(result);
    } catch (error: unknown) {
      if (error instanceof NotFoundException) {
        reply.code(404).send({
          error: 'Not found',
          message: error.message,
        });
      } else {
        const err = error as Error;
        reply.code(500).send({
          error: 'Failed to toggle workspace status',
          message: err.message || 'Unknown error',
        });
      }
    }
  }

  /**
   * Get all channels for a workspace
   * GET /workspaces/:workspaceId/channels
   */
  @Get('workspaces/:workspaceId/channels')
  @ApiGetChannelsForWorkspace()
  async getChannels(
    @Param('workspaceId', ParseUuidPipe) workspaceId: string,
    @Res() reply: FastifyReply,
  ): Promise<void> {
    try {
      const channels = await this.slackService.getChannelsForWorkspace(workspaceId);
      reply.code(200).send(channels);
    } catch (error: unknown) {
      if (error instanceof NotFoundException) {
        reply.code(404).send({
          error: 'Not found',
          message: error.message,
        });
      } else {
        const err = error as Error;
        reply.code(500).send({
          error: 'Failed to fetch channels',
          message: err.message,
        });
      }
    }
  }

  /**
   * Install bot to a channel (join)
   * POST /workspaces/:workspaceId/channels/:channelId/install
   */
  @Post('workspaces/:workspaceId/channels/:channelId/install')
  @ApiInstallChannel()
  async installChannel(
    @Param('workspaceId', ParseUuidPipe) workspaceId: string,
    @Param('channelId') channelId: string,
    @Res() reply: FastifyReply,
  ): Promise<void> {
    try {
      await this.slackService.installChannel(workspaceId, channelId);
      reply.code(200).send({
        success: true,
        message: 'Channel installed successfully',
      });
    } catch (error: unknown) {
      if (error instanceof NotFoundException) {
        reply.code(404).send({
          error: 'Not found',
          message: error.message,
        });
      } else {
        const err = error as Error;
        reply.code(500).send({
          error: 'Failed to install channel',
          message: err.message,
        });
      }
    }
  }

  /**
   * Uninstall bot from a channel (leave)
   * POST /workspaces/:workspaceId/channels/:channelId/uninstall
   */
  @Post('workspaces/:workspaceId/channels/:channelId/uninstall')
  @ApiUninstallChannel()
  async uninstallChannel(
    @Param('workspaceId', ParseUuidPipe) workspaceId: string,
    @Param('channelId') channelId: string,
    @Res() reply: FastifyReply,
  ): Promise<void> {
    try {
      await this.slackService.uninstallChannel(workspaceId, channelId);
      reply.code(200).send({
        success: true,
        message: 'Channel uninstalled successfully',
      });
    } catch (error: unknown) {
      if (error instanceof NotFoundException) {
        reply.code(404).send({
          error: 'Not found',
          message: error.message,
        });
      } else {
        const err = error as Error;
        reply.code(500).send({
          error: 'Failed to uninstall channel',
          message: err.message,
        });
      }
    }
  }

  /**
   * Completely uninstall the app from a Slack workspace
   * DELETE /workspaces/:workspaceId
   */
  @Delete('workspaces/:workspaceId')
  @ApiUninstallWorkspace()
  async uninstallWorkspace(
    @Param('workspaceId', ParseUuidPipe) workspaceId: string,
    @Res() reply: FastifyReply,
  ): Promise<void> {
    try {
      await this.slackService.uninstallWorkspace(workspaceId);
      reply.code(200).send({
        success: true,
        message: 'Workspace uninstalled successfully',
      });
    } catch (error: unknown) {
      if (error instanceof NotFoundException) {
        reply.code(404).send({
          error: 'Not found',
          message: error.message,
        });
      } else {
        const err = error as Error;
        reply.code(500).send({
          error: 'Failed to uninstall workspace',
          message: err.message,
        });
      }
    }
  }

  // ==================== Admin API Routes End ====================
}
