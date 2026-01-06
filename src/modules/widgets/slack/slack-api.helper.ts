import { Injectable, Logger } from '@nestjs/common';
import { WebClient, ChannelsListResponse } from '@slack/web-api';
import {
  Channel,
  GetAllChannelsResult,
  GetChannelInfoResult,
  GetPublicChannelsResult,
  SendMessageResult,
  UpdateMessageResult,
} from './slack.interface';

/**
 * Helper service for low-level Slack API calls
 */
@Injectable()
export class SlackApiHelper {
  private readonly logger = new Logger(SlackApiHelper.name);

  private getClient(botToken: string): WebClient {
    return new WebClient(botToken);
  }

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

        const response: ChannelsListResponse = await client.conversations.list({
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
      return allChannels;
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

        const response: ChannelsListResponse = await client.conversations.list({
          types: 'public_channel,private_channel',
          exclude_archived: true,
          limit: 200, // Maximum recommended by Slack
          cursor,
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
      return allChannels;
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
      const response: ChannelsListResponse = await client.conversations.join({
        channel: channelId,
      });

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

  /**
   * Uninstall app from Slack workspace
   */
  async uninstallApp(
    botToken: string,
    clientId: string,
    clientSecret: string,
  ): Promise<{ ok: boolean; error?: string }> {
    const client = this.getClient(botToken);
    try {
      const result = await client.apps.uninstall({
        client_id: clientId,
        client_secret: clientSecret,
      });

      return {
        ok: result.ok || false,
        error: result.error,
      };
    } catch (error: unknown) {
      const err = error as Error;
      return {
        ok: false,
        error: err.message || 'unknown error',
      };
    }
  }

  /**
   * Revoke authentication tokens
   */
  async revokeToken(botToken: string): Promise<{ ok: boolean; error?: string }> {
    const client = this.getClient(botToken);
    try {
      const result = await client.auth.revoke();
      return {
        ok: result.ok || false,
        error: result.error,
      };
    } catch (error: unknown) {
      const err = error as Error;
      return {
        ok: false,
        error: err.message || 'unknown error',
      };
    }
  }
}
