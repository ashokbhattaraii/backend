export interface McpTool {
  id: string;
  name: string;
  description: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface MCPToolInfo {
  name: string;
  description: string;
  inputSchema?: {
    type?: string;
    properties?: Record<
      string,
      {
        type: string;
        description?: string;
      }
    >;
    required?: string[];
  };
  serverId?: string;
  serverName?: string;
  sectorName?: string;
}

export interface MCPToolFilterOptions {
  enabledTools?: string[];
  disabledTools?: string[];
}

export type McpToolResponse = MCPToolInfo[];
