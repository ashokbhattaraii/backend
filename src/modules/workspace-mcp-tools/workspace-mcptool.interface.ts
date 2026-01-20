import { WorkspaceMcpTool } from '@prisma-client';
import { JsonValue } from '@prisma/client/runtime/client';

export type ToggleResponse =
  | WorkspaceMcpTool
  | {
      workspaceId: string;
      mcpToolId: string;
      message: string;
    }
  | { message: string };

export interface DisabledToolsResponse {
  name: string;
  url: string;
  headers: JsonValue;
  disabledTools: string[];
}

export interface UpdateWorkspaceMcpToolDto {
  enabled: boolean;
}
