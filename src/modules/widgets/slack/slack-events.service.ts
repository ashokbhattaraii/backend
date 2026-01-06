import { Injectable, Logger } from '@nestjs/common';
import { RAGService } from '@modules/rag/rag.service';
import { WidgetService } from '@prisma-client';
import { PrismaService } from '@prisma/prisma.service';
import { GenericMessageEvent } from '@slack/types';
import { WebClient } from '@slack/web-api';
import { EventCallbackPayload, FindWidgetByTeamIdResult } from './slack.interface';

/**
 * Service for handling Slack event processing
 */
@Injectable()
export class SlackEventsService {
  private readonly logger = new Logger(SlackEventsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly ragService: RAGService,
  ) {}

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
        replyText = `Sorry, I encountered an error while processing your request. Please try again later.`;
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

  /**
   * Find widget by Slack team ID
   */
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
