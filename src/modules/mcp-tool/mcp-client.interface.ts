// MCP Tool Info Interface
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
}

// MCP Server Configuration
export interface MCPServerConfig {
  serverUrl: string;
  headers?: Record<string, string>;
  enabledTools?: string[];
  disabledTools?: string[];
}

// MCP JSON-RPC Response Types
export interface MCPError {
  code: number;
  message: string;
  data?: unknown;
}

export interface MCPInitializeResult {
  protocolVersion: string;
  capabilities: Record<string, unknown>;
  serverInfo?: {
    name: string;
    version: string;
  };
  sessionId?: string;
}

export interface MCPTool {
  name: string;
  description?: string;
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
}

export interface MCPToolsListResult {
  tools: MCPTool[];
}

export interface MCPToolCallResult {
  content?: Array<{
    type: string;
    text?: string;
  }>;
  isError?: boolean;
}

export interface MCPResponse<T = unknown> {
  jsonrpc: '2.0';
  id: number;
  result?: T;
  error?: MCPError;
}
