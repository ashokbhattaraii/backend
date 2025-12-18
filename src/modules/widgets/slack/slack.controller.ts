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
import { ParseUuidPipe } from '@common/pipes/parse-uuid.pipe';
import {
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import * as crypto from 'crypto';
import { FastifyReply, FastifyRequest } from 'fastify';
import {
  ChannelResponseDto,
  ErrorResponseDto,
  OAuthCallbackQueryDto,
  OAuthInstallQueryDto,
  OAuthInstallResponseDto,
  SuccessResponseDto,
  WorkspaceResponseDto,
} from './dto';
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
  @ApiOperation({
    summary: 'Get Slack OAuth installation URL',
    description:
      'Generates a Slack OAuth installation URL for the specified workspace',
  })
  @ApiQuery({ name: 'workspaceId', required: false, type: String })
  @ApiResponse({
    status: 200,
    description: 'OAuth installation URL generated successfully',
    type: OAuthInstallResponseDto,
  })
  @ApiResponse({
    status: 500,
    description: 'Failed to generate OAuth URL',
    type: ErrorResponseDto,
  })
  install(
    @Query() query: OAuthInstallQueryDto,
    @Res() reply: FastifyReply,
  ): void {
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

      console.log(
        `Generated Slack OAuth URL: ${installUrl}${query.workspaceId ? ` (workspace: ${query.workspaceId})` : ''}`,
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
  @ApiOperation({
    summary: 'Handle Slack OAuth callback',
    description:
      'Processes the OAuth callback from Slack and redirects to the frontend',
  })
  @ApiQuery({ name: 'code', required: false, type: String })
  @ApiQuery({ name: 'state', required: false, type: String })
  @ApiQuery({ name: 'error', required: false, type: String })
  @ApiResponse({
    status: 302,
    description: 'Redirects to frontend with installation details',
  })
  @ApiResponse({
    status: 400,
    description: 'OAuth authorization failed or missing code',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 500,
    description: 'Failed to complete OAuth flow',
    type: ErrorResponseDto,
  })
  async callback(
    @Query() query: OAuthCallbackQueryDto,
    @Res() reply: FastifyReply,
  ): Promise<void> {
    if (query.error) {
      reply.code(400).send({
        error: 'OAuth authorization failed',
        details: query.error,
      });
      return;
    }

    if (!query.code) {
      reply.code(400).send({
        error: 'Missing authorization code',
      });
      return;
    }

    try {
      const result = await this.slackService.handleOAuthCallback(
        query.code,
        query.state ?? '',
      );
      ///admin/workspaces/6200fade-9be7-4997-b563-6e614fa841b9/integrations/slack
      // Redirect to admin dashboard with the newly installed workspace selected
      reply
        .code(302)
        .redirect(
          `${process.env.FRONTEND_URL}/admin/workspaces/${result.workspace}/integrations/slack?widgetWorkspaceId=${result.teamId}&workspaceId=${result.workspace}`,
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
  @ApiOperation({
    summary: 'Get all installed Slack workspaces',
    description:
      'Returns a list of all Slack workspaces where the app is installed',
  })
  @ApiResponse({
    status: 200,
    description: 'List of installed workspaces',
    type: [WorkspaceResponseDto],
  })
  @ApiResponse({
    status: 500,
    description: 'Failed to fetch workspaces',
    type: ErrorResponseDto,
  })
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
  @ApiOperation({
    summary: 'Get Slack workspace by internal workspace ID or slug',
    description:
      'Returns the Slack workspace information for the specified internal workspace ID or slug. Automatically detects if the identifier is a UUID or slug.',
  })
  @ApiParam({
    name: 'identifier',
    description:
      'Workspace ID (UUID) or slug. The endpoint automatically detects the type.',
    example: '550e8400-e29b-41d4-a716-446655440000',
    type: String,
  })
  @ApiResponse({
    status: 200,
    description: 'Slack workspace found',
    type: WorkspaceResponseDto,
  })
  @ApiResponse({
    status: 404,
    description: 'Workspace or Slack workspace not found',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 500,
    description: 'Failed to fetch workspace',
    type: ErrorResponseDto,
  })
  async getWorkspaceByInternalIdOrSlug(
    @Param('identifier') identifier: string,
    @Res() reply: FastifyReply,
  ): Promise<void> {
    try {
      const workspace =
        await this.slackService.getWorkspaceByInternalIdOrSlug(identifier);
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
  @ApiOperation({
    summary: 'Toggle Slack workspace status',
    description:
      'Toggles the active/inactive status of a Slack workspace for the specified workspace UUID.',
  })
  @ApiParam({
    name: 'workspaceId',
    description: 'Workspace ID (UUID)',
    example: '550e8400-e29b-41d4-a716-446655440000',
    type: String,
  })
  @ApiResponse({
    status: 200,
    description: 'Workspace status toggled successfully',
    schema: {
      type: 'object',
      properties: {
        status: {
          type: 'boolean',
          description: 'New status (true = active, false = inactive)',
        },
        message: { type: 'string', description: 'Status change message' },
      },
    },
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid UUID format',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 404,
    description: 'Workspace or Slack workspace not found',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 500,
    description: 'Failed to toggle workspace status',
    type: ErrorResponseDto,
  })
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
  @ApiOperation({
    summary: 'Get all channels for a Slack workspace',
    description:
      'Returns a list of all channels in the specified Slack workspace with their connection status',
  })
  @ApiParam({
    name: 'workspaceId',
    description: 'Internal workspace ID (UUID)',
    example: '550e8400-e29b-41d4-a716-446655440000',
    type: String,
  })
  @ApiResponse({
    status: 200,
    description: 'List of channels',
    type: [ChannelResponseDto],
  })
  @ApiResponse({
    status: 404,
    description: 'Workspace or Slack workspace not found',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 500,
    description: 'Failed to fetch channels',
    type: ErrorResponseDto,
  })
  async getChannels(
    @Param('workspaceId', ParseUuidPipe) workspaceId: string,
    @Res() reply: FastifyReply,
  ): Promise<void> {
    try {
      const channels =
        await this.slackService.getChannelsForWorkspace(workspaceId);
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
  @ApiOperation({
    summary: 'Install bot to a Slack channel',
    description:
      'Joins the bot to the specified channel in Slack and adds it to the workspace targets array',
  })
  @ApiParam({
    name: 'workspaceId',
    description: 'Internal workspace ID (UUID)',
    example: '550e8400-e29b-41d4-a716-446655440000',
    type: String,
  })
  @ApiParam({
    name: 'channelId',
    description: 'Slack channel ID',
    example: 'C0A335M7MHU',
  })
  @ApiResponse({
    status: 200,
    description: 'Channel installed successfully',
    type: SuccessResponseDto,
  })
  @ApiResponse({
    status: 404,
    description: 'Workspace or Slack workspace not found',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 500,
    description: 'Failed to install channel',
    type: ErrorResponseDto,
  })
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
  @ApiOperation({
    summary: 'Uninstall bot from a Slack channel',
    description:
      'Removes the bot from the specified channel in Slack and removes it from the workspace targets array',
  })
  @ApiParam({
    name: 'workspaceId',
    description: 'Internal workspace ID (UUID)',
    example: '550e8400-e29b-41d4-a716-446655440000',
    type: String,
  })
  @ApiParam({
    name: 'channelId',
    description: 'Slack channel ID',
    example: 'C0A335M7MHU',
  })
  @ApiResponse({
    status: 200,
    description: 'Channel uninstalled successfully',
    type: SuccessResponseDto,
  })
  @ApiResponse({
    status: 404,
    description: 'Workspace or Slack workspace not found',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 500,
    description: 'Failed to uninstall channel',
    type: ErrorResponseDto,
  })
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
  @ApiOperation({
    summary: 'Uninstall app from Slack workspace',
    description:
      'Completely removes the app from the specified Slack workspace, revoking all tokens',
  })
  @ApiParam({
    name: 'workspaceId',
    description: 'Internal workspace ID (UUID)',
    example: '550e8400-e29b-41d4-a716-446655440000',
    type: String,
  })
  @ApiResponse({
    status: 200,
    description: 'Workspace uninstalled successfully',
    type: SuccessResponseDto,
  })
  @ApiResponse({
    status: 404,
    description: 'Workspace or Slack workspace not found',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 500,
    description: 'Failed to uninstall workspace',
    type: ErrorResponseDto,
  })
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
