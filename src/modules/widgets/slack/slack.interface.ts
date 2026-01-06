import { Widget } from '@prisma-client';
import type { GenericMessageEvent } from '@slack/types';
import {
  ChatPostMessageResponse,
  ChatUpdateResponse,
  ConversationsInfoResponse,
  ConversationsListResponse,
} from '@slack/web-api';

// Slack Events API payload types
export interface UrlVerificationPayload {
  type: 'url_verification';
  token: string;
  challenge: string;
}

export interface EventCallbackPayload {
  type: 'event_callback';
  token: string;
  team_id: string;
  api_app_id: string;
  event: GenericMessageEvent;
  event_id: string;
  event_time: number;
}

export type SlackEventPayload = UrlVerificationPayload | EventCallbackPayload;

export interface Channel {
  id: string;
  name: string;
  is_private?: boolean;
  is_archived?: boolean;
  is_member?: boolean;
}

export type GetInstallUrlResult = string;

export interface HandleOAuthCallbackResult {
  teamId: string;
  teamName?: string;
  workspaceId: string;
  workspaceSlug: string;
}

export interface WorkspacesItem {
  teamId: string;
  teamName?: string;
  installedAt: string;
}

export type GetWorkspacesResult = WorkspacesItem[];

export type GetPublicChannelsResult = ConversationsListResponse['channels'];

export type GetAllChannelsResult = ConversationsListResponse['channels'];

export type ToggleWorkspaceStatusResult = Pick<Widget, 'status'> & { message: string };

export type SendMessageSuccessResult = {
  readonly ok: true;
  readonly ts?: NonNullable<ChatPostMessageResponse['ts']>;
  readonly error?: never;
};

export type SendMessageErrorResult = {
  readonly ok: false;
  readonly ts?: never;
  readonly error: NonNullable<ChatPostMessageResponse['error']>;
};

export type SendMessageResult = Readonly<SendMessageSuccessResult | SendMessageErrorResult>;

export type UpdateMessageSuccessResult = {
  readonly ok: true;
  readonly ts?: NonNullable<ChatUpdateResponse['ts']>;
  readonly error?: never;
};

export type UpdateMessageErrorResult = {
  readonly ok: false;
  readonly ts?: never;
  readonly error: NonNullable<ChatUpdateResponse['error']>;
};

export type UpdateMessageResult = Readonly<UpdateMessageSuccessResult | UpdateMessageErrorResult>;

export type GetChannelInfoResult = ConversationsInfoResponse['channel'] | null;

export type GetChannelsForWorkspaceResult = NonNullable<ConversationsListResponse['channels']>;

export type FindWidgetByTeamIdResult = Widget | null;
