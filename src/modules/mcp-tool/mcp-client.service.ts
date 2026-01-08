import { Injectable, Logger } from '@nestjs/common';
import {
  MCPToolInfo,
  MCPServerConfig,
  MCPResponse,
  MCPInitializeResult,
  MCPToolsListResult,
  MCPToolCallResult,
  MCPTool,
} from './mcp-client.interface';

@Injectable()
export class MCPClientService {
  private readonly logger = new Logger(MCPClientService.name);
  private requestIdCounter = 0;

  /**
   * Check if a tool should be included based on filter configuration
   */
  private shouldIncludeTool(
    toolName: string,
    enabledTools?: string[],
    disabledTools?: string[],
  ): boolean {
    // If enabledTools is specified, only include tools in that list
    if (enabledTools && enabledTools.length > 0) {
      return enabledTools.includes(toolName);
    }

    // If disabledTools is specified, exclude tools in that list
    if (disabledTools && disabledTools.length > 0) {
      return !disabledTools.includes(toolName);
    }

    // By default, include all tools
    return true;
  }

  /**
   * Filter out internal/meta tools
   */
  private isInternalTool(toolName: string): boolean {
    const internalToolPatterns = ['list_tools', 'wrapper', 'internal_', 'meta_'];
    return internalToolPatterns.some((pattern) => toolName.toLowerCase().includes(pattern));
  }

  /**
   * Parse response from MCP server, supporting both plain JSON and SSE formats
   * Tries JSON.parse first, then falls back to SSE parsing
   */
  private async parseSSEResponse<T = unknown>(response: Response): Promise<MCPResponse<T>> {
    const responseText = await response.text();

    // Try parsing as plain JSON first
    try {
      return JSON.parse(responseText) as MCPResponse<T>;
    } catch {
      // If plain JSON fails, try SSE format
    }

    // Parse SSE format - extract JSON from event data
    const sseDataLines = responseText
      .split('\n')
      .filter((line) => line.startsWith('data: '))
      .map((line) => line.substring(6));

    if (sseDataLines.length === 0) {
      const preview = responseText.substring(0, 200);
      throw new Error(
        `Invalid MCP response format: Expected JSON or SSE, received: "${preview}${
          responseText.length > 200 ? '...' : ''
        }"`,
      );
    }

    const ssePayload = sseDataLines.join('');
    try {
      return JSON.parse(ssePayload) as MCPResponse<T>;
    } catch (sseJsonError) {
      throw new Error(
        `Failed to parse SSE payload as JSON: ${
          sseJsonError instanceof Error ? sseJsonError.message : String(sseJsonError)
        }`,
      );
    }
  }

  /**
   * Initialize MCP session and fetch available tools
   */
  async fetchMCPTools(config: MCPServerConfig): Promise<{
    tools: MCPTool[];
    sessionId: string | null;
    success: boolean;
  }> {
    const { serverUrl, headers } = config;
    const mcpEndpoint = `${serverUrl}`;

    try {
      // Initialize session
      const initResponse = await fetch(mcpEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json, text/event-stream',
          ...(headers || {}),
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          method: 'initialize',
          params: {
            protocolVersion: '2024-11-05',
            capabilities: {},
            clientInfo: {
              name: 'nestjs-mcp-client',
              version: '1.0.0',
            },
          },
          id: ++this.requestIdCounter,
        }),
      });

      if (!initResponse.ok) {
        throw new Error(`MCP init failed with status: ${initResponse.status}`);
      }

      const initData = await this.parseSSEResponse<MCPInitializeResult>(initResponse);
      if (initData.error) {
        throw new Error(`MCP init error: ${initData.error.message}`);
      }

      // Get session ID from response headers or body
      const sessionId =
        initResponse.headers.get('mcp-session-id') || initData.result?.sessionId || null;

      // Now fetch tools list
      const toolsResponse = await fetch(mcpEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json, text/event-stream',
          ...(headers || {}),
          ...(sessionId && { 'mcp-session-id': sessionId }),
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          method: 'tools/list',
          params: {},
          id: ++this.requestIdCounter,
        }),
      });

      if (!toolsResponse.ok) {
        throw new Error(`MCP tools/list failed with status: ${toolsResponse.status}`);
      }

      const toolsData = await this.parseSSEResponse<MCPToolsListResult>(toolsResponse);
      if (toolsData.error) {
        throw new Error(`MCP tools/list error: ${toolsData.error.message}`);
      }

      return {
        tools: toolsData.result?.tools || [],
        sessionId,
        success: true,
      };
    } catch (error) {
      this.logger.error(
        `Error fetching MCP tools from ${serverUrl}: ${error instanceof Error ? error.message : 'unknown error'}`,
        error instanceof Error ? error.stack : undefined,
      );
      return { tools: [], sessionId: null, success: false };
    }
  }

  /**
   * Calls an MCP tool
   */
  async callMCPTool(
    config: MCPServerConfig,
    toolName: string,
    args: Record<string, unknown>,
    sessionId: string | null,
  ): Promise<string> {
    const { serverUrl, headers } = config;
    const mcpEndpoint = `${serverUrl}`;

    try {
      const response = await fetch(mcpEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json, text/event-stream',
          ...(headers || {}),
          ...(sessionId && { 'mcp-session-id': sessionId }),
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          method: 'tools/call',
          params: {
            name: toolName,
            arguments: args,
          },
          id: ++this.requestIdCounter,
        }),
      });

      if (!response.ok) {
        throw new Error(`MCP tool call failed with status: ${response.status}`);
      }

      const data = await this.parseSSEResponse<MCPToolCallResult>(response);
      if (data.error) {
        throw new Error(`MCP tool call error: ${data.error.message}`);
      }

      return (
        data.result?.content?.[0]?.text || JSON.stringify(data.result) || 'Tool call completed'
      );
    } catch (error) {
      this.logger.error(
        `Error calling MCP tool ${toolName}: ${error instanceof Error ? error.message : 'unknown error'}`,
      );
      throw error;
    }
  }

  /**
   * Lists all available tools from the MCP server
   * Filters out internal tools and applies user-defined filters
   */
  async listMCPTools(config: MCPServerConfig): Promise<MCPToolInfo[]> {
    const { tools } = await this.fetchMCPTools(config);

    return tools
      .filter((tool: MCPTool) => {
        // Filter out internal/meta tools
        if (this.isInternalTool(tool.name)) {
          return false;
        }

        // Apply user-defined enable/disable filters
        return this.shouldIncludeTool(tool.name, config.enabledTools, config.disabledTools);
      })
      .map((tool: MCPTool): MCPToolInfo => {
        // Check if tool has parameters
        const hasParameters =
          tool.inputSchema?.properties && Object.keys(tool.inputSchema.properties).length > 0;

        // Add note to description if tool has no parameters
        const enhancedDescription = hasParameters
          ? tool.description || 'No description provided'
          : `${tool.description || 'No description provided'} [Note: This tool takes NO parameters - call with empty object {}]`;

        return {
          name: tool.name,
          description: enhancedDescription,
          inputSchema: tool.inputSchema,
        };
      });
  }
}
