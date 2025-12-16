import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Param,
  Post,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import * as crypto from 'crypto';
import { FastifyReply, FastifyRequest } from 'fastify';
import { SlackService } from './slack.service';

@Controller('widgets/slack')
export class SlackController {
  constructor(private readonly slackService: SlackService) {}

  // ==================== OAuth Routes Start ====================

  /**
   * Get Slack OAuth installation URL
   * GET /oauth/install?workspaceId=xxx
   * Returns JSON with installUrl for frontend to handle redirect
   * @param workspaceId - Optional workspace ID to associate with this installation
   */
  @Get('oauth/install')
  install(
    @Query('workspaceId') workspaceId: string,
    @Res() reply: FastifyReply,
  ): void {
    try {
      const installUrl = this.slackService.getInstallUrl(workspaceId);

      // Validate URL before returning
      if (!installUrl || !installUrl.includes('slack.com')) {
        reply.code(500).send({
          error: 'OAuth configuration error',
          message:
            'Invalid OAuth URL generated. Please check your environment variables: SLACK_CLIENT_ID, SLACK_CLIENT_SECRET, SLACK_REDIRECT_URI',
        });
        return;
      }

      console.log(
        `Generated Slack OAuth URL: ${installUrl}${workspaceId ? ` (workspace: ${workspaceId})` : ''}`,
      );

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
  async callback(
    @Query('code') code: string,
    @Query('error') error: string,
    @Query('state') state: string,
    @Res() reply: FastifyReply,
  ): Promise<void> {
    if (error) {
      reply.code(400).send({
        error: 'OAuth authorization failed',
        details: error,
      });
      return;
    }

    if (!code) {
      reply.code(400).send({
        error: 'Missing authorization code',
      });
      return;
    }

    try {
      const result = await this.slackService.handleOAuthCallback(code, state);

      // Redirect to admin dashboard with the newly installed workspace selected
      reply
        .code(302)
        .redirect(
          `${process.env.FRONTEND_URL}/admin/workspaces/${result.workspace}?widgetWorkspaceId=${result.teamId}&workspaceId=${result.workspace}`,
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
  async handleEvents(
    @Req() req: FastifyRequest & { rawBody?: Buffer },
    @Res() reply: FastifyReply,
    @Headers('x-slack-signature') signature: string,
    @Headers('x-slack-request-timestamp') timestamp: string,
    @Headers('x-slack-retry-num') retryNum: string,
    @Headers('x-slack-retry-reason') retryReason: string,
    @Body() body: any,
  ): Promise<void> {
    console.log('***', 'handleEventsController', '***', body);
    // Handle URL verification challenge
    if (body && body.type === 'url_verification') {
      reply.code(200).send({ challenge: body.challenge });
      return;
    }

    // Ignore Slack retries to avoid duplicate responses
    if (retryNum) {
      console.log(
        `Ignoring Slack retry (num: ${retryNum}, reason: ${retryReason || 'unknown'})`,
      );
      reply.header('X-Slack-No-Retry', '1').code(200).send({ ok: true });
      return;
    }

    // Verify raw body is present
    const rawBody = (req as any).rawBody;
    if (!rawBody) {
      reply
        .code(400)
        .send({ error: 'Missing raw body for signature verification' });
      return;
    }

    // Verify Slack signature
    const signingSecret = process.env.SLACK_SIGNING_SECRET;
    if (signingSecret && signature && timestamp) {
      // Get raw body - it should be a Buffer from fastify-raw-body
      const rawBody = (req as any).rawBody;
      if (!rawBody) {
        reply
          .code(400)
          .send({ error: 'Missing raw body for signature verification' });
        return;
      }

      const isValid = this.verifySlackSignature(
        signingSecret,
        signature,
        timestamp,
        Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(rawBody),
      );

      if (!isValid) {
        reply.code(401).send({ error: 'Invalid signature' });
        return;
      }
    }

    // Process the event
    try {
      await this.slackService.processEvent(body);
      reply.code(200).send({ ok: true });
    } catch (error: unknown) {
      const err = error as Error;
      console.error('Error processing event:', error);
      reply.code(500).send({ error: err.message || 'Unknown error' });
    }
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
    return crypto.timingSafeEqual(
      Buffer.from(mySignature),
      Buffer.from(signature),
    );
  }

  // ==================== Admin API Routes Start ====================

  /**
   * Get all installed workspaces
   * GET /workspaces
   */
  @Get('workspaces')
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
   * Get all channels for a workspace
   * GET /workspaces/:teamId/channels
   */
  @Get('workspaces/:teamId/channels')
  async getChannels(
    @Param('teamId') teamId: string,
    @Res() reply: FastifyReply,
  ): Promise<void> {
    try {
      const channels = await this.slackService.getChannelsForWorkspace(teamId);
      reply.code(200).send(channels);
    } catch (error: unknown) {
      const err = error as Error;
      reply.code(500).send({
        error: 'Failed to fetch channels',
        message: err.message,
      });
    }
  }

  /**
   * Install bot to a channel (join)
   * POST /workspaces/:teamId/channels/:channelId/install
   */
  @Post('workspaces/:teamId/channels/:channelId/install')
  async installChannel(
    @Param('teamId') teamId: string,
    @Param('channelId') channelId: string,
    @Res() reply: FastifyReply,
  ): Promise<void> {
    try {
      await this.slackService.installChannel(teamId, channelId);
      reply.code(200).send({
        success: true,
        message: 'Channel installed successfully',
      });
    } catch (error: unknown) {
      const err = error as Error;
      reply.code(500).send({
        error: 'Failed to install channel',
        message: err.message,
      });
    }
  }

  /**
   * Uninstall bot from a channel (leave)
   * POST /workspaces/:teamId/channels/:channelId/uninstall
   */
  @Post('workspaces/:teamId/channels/:channelId/uninstall')
  async uninstallChannel(
    @Param('teamId') teamId: string,
    @Param('channelId') channelId: string,
    @Res() reply: FastifyReply,
  ): Promise<void> {
    try {
      await this.slackService.uninstallChannel(teamId, channelId);
      reply.code(200).send({
        success: true,
        message: 'Channel uninstalled successfully',
      });
    } catch (error: unknown) {
      const err = error as Error;
      reply.code(500).send({
        error: 'Failed to uninstall channel',
        message: err.message,
      });
    }
  }

  /**
   * Completely uninstall the app from a Slack workspace
   * DELETE /workspaces/:teamId
   */
  @Delete('workspaces/:teamId')
  async uninstallWorkspace(
    @Param('teamId') teamId: string,
    @Res() reply: FastifyReply,
  ): Promise<void> {
    try {
      await this.slackService.uninstallWorkspace(teamId);
      reply.code(200).send({
        success: true,
        message: 'Workspace uninstalled successfully',
      });
    } catch (error: unknown) {
      const err = error as Error;
      reply.code(500).send({
        error: 'Failed to uninstall workspace',
        message: err.message,
      });
    }
  }

  // ==================== Admin API Routes End ====================
}
