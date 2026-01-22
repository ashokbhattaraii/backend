import { McpServer, McpServerType, McpTool, Prisma } from '@prisma-client';

export type McpServerResponse = Omit<McpServer, 'authentication'>;

export type McpServerWithToolsResponse = McpServerResponse & {
  mcpTools: McpTool[];
};

export interface McpServerValidationResult {
  valid: boolean;
  error?: string;
}

export type McpToolWithWorkspaceState = McpServer & {
  mcpTools: {
    workspaceTools: { id: string }[];
    enabled: boolean;
  }[];
};
export interface SyncToolsResponse {
  synced: number;
  created: number;
  updated: number;
  errors: number;
  tools: McpTool[];
}

export const MCP_SERVER_PUBLIC_SELECT = {
  id: true,
  name: true,
  url: true,
  type: true,
  sectorName: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  authentication: true,
} satisfies Prisma.McpServerSelect;

export const MCP_SERVER_WITH_TOOLS_SELECT = {
  ...MCP_SERVER_PUBLIC_SELECT,
  mcpTools: {
    orderBy: {
      createdAt: 'asc',
    },
  },
} satisfies Prisma.McpServerSelect;

export interface McpServerPayload {
  name: McpServer['name'];
  url: McpServer['url'];
  type: McpServerType;
  authentication: Record<string, string>;
  sectorName: McpServer['sectorName'];
}
