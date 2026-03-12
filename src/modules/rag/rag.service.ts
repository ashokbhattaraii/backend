import { Injectable, Logger } from '@nestjs/common';
import { QdrantClient } from '@qdrant/js-client-rest';
import axios, { AxiosResponse } from 'axios';
import { PrismaService } from '@prisma/prisma.service';
import { SearchResultDto as SearchResult, RAGResponseDto as RAGResponse } from './dto';
import { UUID } from 'node:crypto';
import { ChatOpenAI } from '@langchain/openai';

import { HumanMessage, ToolMessage, BaseMessage, AIMessage } from '@langchain/core/messages';
import { DynamicStructuredTool } from '@langchain/core/tools';
import { z } from 'zod';
import { WorkspaceMcpToolService } from '../workspace-mcp-tools/workspace-mcptool-service';
import { MCPClientUtils } from '../mcp-tool/mcp-client.utils';
import { MCPServerConfig } from '../mcp-tool/mcp-client.interface';
import { decryptPayload } from '@utils/decrypt';
import { createToolEmbeddings, searchTools, MCPTool } from '@utils/mcp-discovery';
import { estimateLLMCost } from '@utils/llmCostCalculator';

interface OllamaModel {
  name: string;
  modified_at: string;
  size: number;
}

interface OllamaModelsResponse {
  models: OllamaModel[];
}

@Injectable()
export class RAGService {
  private readonly privateKey = process.env.PRIVATE_KEY || '';
  private readonly logger = new Logger(RAGService.name);
  private readonly qdrant = new QdrantClient({
    url: process.env.QDRANT_URL,
    apiKey: process.env.QDRANT_API_KEY,
    checkCompatibility: false,
  });
  private readonly llmURL = process.env.OLLAMA_URL;
  constructor(
    private readonly prisma: PrismaService,
    private readonly workspaceMcpToolService: WorkspaceMcpToolService,
    private readonly mcpClientUtils: MCPClientUtils,
  ) {}

  private parseGenericUsage(usage: Record<string, unknown>): {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  } {
    const promptTokens = Number(usage?.input_tokens ?? usage?.prompt_tokens ?? usage?.prompt ?? 0);
    const completionTokens = Number(
      usage?.output_tokens ?? usage?.completion_tokens ?? usage?.completion ?? 0,
    );
    const totalTokens = Number(usage?.total_tokens ?? promptTokens + completionTokens);

    return { promptTokens, completionTokens, totalTokens };
  }

  private extractUsageFromResponse(response: AIMessage): Record<string, unknown> | null {
    // Try multiple locations for usage metadata
    const metadata = (response as AIMessage).usage_metadata;
    if (metadata) {
      return metadata as Record<string, unknown>;
    }
    const tokenUsage = response.response_metadata?.tokenUsage;
    return tokenUsage ? (tokenUsage as Record<string, unknown>) : null;
  }

  private jsonSchemaToZod(schema: Record<string, unknown> | undefined): z.ZodTypeAny {
    if (!schema || !schema.properties) {
      return z.object({});
    }

    const shape: Record<string, z.ZodTypeAny> = {};
    const properties = schema.properties as Record<string, Record<string, unknown>>;
    const required = (schema.required as string[]) || [];

    for (const [key, value] of Object.entries(properties)) {
      const prop = value;
      let zodType: z.ZodTypeAny;

      switch (prop.type) {
        case 'string':
          zodType = z.string();
          break;
        case 'number':
          zodType = z.number();
          break;
        case 'integer':
          zodType = z.number().int();
          break;
        case 'boolean':
          zodType = z.boolean();
          break;
        case 'array':
          zodType = z.array(z.any());
          break;
        case 'object':
          zodType = z.record(z.string(), z.any());
          break;
        default:
          zodType = z.any();
      }

      if (prop.description && typeof prop.description === 'string') {
        zodType = zodType.describe(prop.description);
      }

      if (!required.includes(key)) {
        zodType = zodType.optional();
      }

      shape[key] = zodType;
    }

    return z.object(shape);
  }

  private async getOrgSpecificSettings(workspaceId: string): Promise<{
    embeddingModel: string;
    chatModel: string;
    temperature: number;
    systemPrompt: string;
    llmProvider: string;
    apiKey: string;
  }> {
    try {
      const workspaceSettings = await this.prisma.workspaceSettings.findFirst({
        where: { workspaceId },
      });

      const embeddingModel = workspaceSettings?.embeddingModel || 'nomic-embed-text:latest';
      const chatModel = workspaceSettings?.llmModel || 'llama3.1:latest';
      const temperature = workspaceSettings?.temperature || 0.7;
      const systemPrompt =
        workspaceSettings?.systemPrompt ||
        'You are a helpful AI assistant that answers questions based on the provided context. Follow these guidelines:\n1. Use only the information provided in the context below\n2. If you cannot find relevant information in the context, say so clearly\n3. Be concise but comprehensive in your answers\n4. Cite specific parts of the context when possible\n5. If the context is insufficient, explain what additional information would be helpful';
      const llmProvider = workspaceSettings?.provider as string;
      const wsApiKey: string | null = workspaceSettings?.apiKey || null;

      const apiKey: string = wsApiKey ? decryptPayload(this.privateKey, wsApiKey) : 'ollama';
      this.logger.debug(
        `Using models for org ${workspaceId}: embedding=${embeddingModel}, chat=${chatModel}`,
      );

      return {
        embeddingModel,
        chatModel,
        temperature,
        systemPrompt,
        llmProvider,
        apiKey,
      };
    } catch (error) {
      this.logger.warn(`Failed to fetch org settings for ${workspaceId}, using defaults:`, error);
      return {
        embeddingModel: 'nomic-embed-text:latest',
        chatModel: 'llama3.1:latest',
        systemPrompt:
          'You are a helpful AI assistant that answers questions based on the provided context. Follow these guidelines:\n1. Use only the information provided in the context below\n2. If you cannot find relevant information in the context, say so clearly\n3. Be concise but comprehensive in your answers\n4. Cite specific parts of the context when possible\n5. If the context is insufficient, explain what additional information would be helpful',
        temperature: 0.7,
        llmProvider: 'ollama',
        apiKey: 'ollama',
      };
    }
  }

  async semanticSearch(
    workspaceId: string,
    query: string,
    limit: number = 5,
  ): Promise<SearchResult[]> {
    const startTime = Date.now();

    try {
      // 1. Get workspace info including organization sector
      const workspace = await this.prisma.workspace.findUnique({
        where: { id: workspaceId },
        include: {
          organization: true,
        },
      });

      if (!workspace) {
        throw new Error(`Workspace ${workspaceId} not found`);
      }

      // 2. Get workspace-specific models
      const { embeddingModel } = await this.getOrgSpecificSettings(workspaceId);

      // 3. Generate embedding for the query using org-specific model
      const queryEmbedding = await this.generateEmbedding(query, embeddingModel);

      // 4. Ensure workspace collection exists and has correct dimensions
      await this.ensureCollectionExists(workspaceId, queryEmbedding.length);

      // 5. Search in workspace collection
      const workspaceSearchResult = await this.qdrant.search(workspaceId, {
        vector: queryEmbedding,
        limit,
        with_payload: true,
      });

      let allResults: SearchResult[] = workspaceSearchResult.map((result) => ({
        id: String(result.id),
        score: result.score || 0,
        payload: result.payload as SearchResult['payload'],
      }));

      // 6. If organization has a sector, search sector collection

      const sector: string | null | undefined = workspace.sector ?? workspace.organization?.sector;
      if (sector) {
        try {
          // Ensure sector collection exists
          await this.ensureCollectionExists(sector, queryEmbedding.length);

          // Search in sector collection
          const sectorSearchResult = await this.qdrant.search(sector, {
            vector: queryEmbedding,
            limit,
            with_payload: true,
          });

          const sectorResults: SearchResult[] = sectorSearchResult.map((result) => ({
            id: String(result.id),
            score: result.score || 0,
            payload: result.payload as SearchResult['payload'],
          }));

          // 7. Get disabled documents for this workspace
          const disabledDocs = await this.prisma.kBToDocument.findMany({
            where: {
              workspaceId,
              enabled: false,
            },
            select: {
              documentId: true,
            },
          });

          const disabledDocIds = new Set(disabledDocs.map((doc) => doc.documentId));

          // 8. Filter sector results - exclude disabled documents
          const filteredSectorResults = sectorResults.filter((result) => {
            const docId = result.payload.documentId;
            return !disabledDocIds.has(docId);
          });

          this.logger.debug(
            `Sector search: found ${sectorResults.length} results, ${filteredSectorResults.length} after filtering`,
          );

          // 9. Merge results from both collections
          allResults = [...allResults, ...filteredSectorResults];
        } catch (error) {
          this.logger.warn(
            `Failed to search sector collection ${sector}, continuing with workspace results only:`,
            error,
          );
        }
      }

      // 10. Sort by score and limit results
      allResults.sort((a, b) => b.score - a.score);
      const finalResults = allResults.slice(0, limit);

      const processingTime = Date.now() - startTime;
      this.logger.log(
        `Semantic search completed in ${processingTime}ms, found ${finalResults.length} results (workspace + sector)`,
      );
      return finalResults;
    } catch (error) {
      this.logger.error('Failed to perform semantic search:', error);
      throw error;
    }
  }

  async sectorSearch(industry: string, query: string, limit: number = 5): Promise<SearchResult[]> {
    const startTime = Date.now();

    try {
      // 1. Get workspace-specific models
      const embeddingModel = 'nomic-embed-text:latest';

      // 2. Generate embedding for the query using org-specific model
      const queryEmbedding = await this.generateEmbedding(query, embeddingModel);

      // 2. Ensure collection exists and has correct dimensions
      await this.ensureCollectionExists(industry, queryEmbedding.length);

      // 3. Search in Qdrant
      const searchResult = await this.qdrant.search(industry, {
        vector: queryEmbedding,
        limit,
        with_payload: true,
      });

      const results: SearchResult[] = searchResult.map((result) => ({
        id: String(result.id),
        score: result.score || 0,
        payload: result.payload as SearchResult['payload'],
      }));

      const processingTime = Date.now() - startTime;
      this.logger.log(
        `Semantic search completed in ${processingTime}ms, found ${results.length} results`,
      );

      return results;
    } catch (error) {
      this.logger.error('Failed to perform semantic search:', error);
      throw error;
    }
  }

  async queryWithRAG(
    workspaceId: string,
    query: string,
    options: {
      maxSources?: number;
      scoreThreshold?: number;
      includeMetadata?: boolean;
    } = {},
  ): Promise<RAGResponse> {
    const startTime = Date.now();
    const { maxSources = 5, includeMetadata = true } = options;
    try {
      // 1. Get workspace-specific models
      const { chatModel, systemPrompt, temperature, llmProvider, apiKey } =
        await this.getOrgSpecificSettings(workspaceId);

      // 2. Check if workspace has MCP tools
      let hasMcpTools = false;
      try {
        const disabledToolsResponse =
          await this.workspaceMcpToolService._getDisabledToolsForWorkspace(workspaceId);
        hasMcpTools = disabledToolsResponse.length > 0;
      } catch (error) {
        this.logger.warn('Failed to check MCP tools availability:', error);
      }

      // 3. Intelligent routing: Decide whether to use tools or context
      let useTools = false;
      if (hasMcpTools) {
        const provider =
          llmProvider === 'ollama'
            ? {
                configuration: {
                  baseURL: `${this.llmURL}/v1`,
                },
              }
            : {};

        const model = new ChatOpenAI({
          apiKey,
          model: chatModel,
          temperature,
          maxTokens: 500,
          ...provider,
        });

        const routingPrompt = `Analyze this user query and determine if it requires external tools or can be answered from a knowledge base.
        User query: "${query}"
        Respond with only 'TOOLS' or 'CONTEXT'.
        - Use TOOLS if: query asks for current/real-time information, needs to perform actions, calculations, or requires data not typically in documents
        - Use CONTEXT if: query asks about information that would be in documents, manuals, or knowledge base`;
        try {
          const routingResponse = await model.invoke([new HumanMessage(routingPrompt)]);
          const decision = String(routingResponse.content).trim().toUpperCase();
          useTools = decision.includes('TOOLS');
          this.logger.debug(`Routing decision: ${useTools ? 'TOOLS' : 'CONTEXT'}`);
        } catch (error) {
          this.logger.warn('Routing failed, defaulting to context-based response:', error);
          useTools = false;
        }
      }

      // 4. Execute based on routing decision
      if (useTools) {
        // Use tools without document search
        this.logger.debug('Using MCP tools to answer query');
        const result = await this.generateAnswer(
          query,
          '', // No context
          chatModel,
          systemPrompt,
          temperature,
          llmProvider,
          apiKey,
          workspaceId,
          false,
        );

        const processingTime = Date.now() - startTime;
        const toolSources = result.toolsUsed
          ? result.toolsUsed.map((toolName, index) => ({
              id: `tool-${index}`,
              score: 1,
              payload: {
                documentId: 'mcp-tool',
                chunk: `Tool: ${toolName}`,
                fileName: 'MCP Tool',
              },
            }))
          : [];

        return {
          answer: result.answer,
          sources: includeMetadata ? toolSources : [],
          confidence: result.toolsUsed ? 100 : 0,
          processingTime,
          totalTokensUsed: result.totalTokens ?? 0,
          costUsd: result.costUsd,
        };
      } else {
        // Use document context without tools
        this.logger.debug('Using document context to answer query');
        const sources = await this.semanticSearch(workspaceId, query, maxSources);

        if (sources.length === 0) {
          return {
            answer:
              "I couldn't find any relevant information in the knowledge base to answer your question.",
            sources: [],
            confidence: 0,
            processingTime: Date.now() - startTime,
          };
        }

        const context = sources
          .map((source, index) => `[${index + 1}] ${source.payload.chunk}`)
          .join('\n\n');

        const result = await this.generateAnswer(
          query,
          context,
          chatModel,
          systemPrompt,
          temperature,
          llmProvider,
          apiKey,
          undefined, // No workspace/tools
          false,
        );

        const avgScore = sources.reduce((sum, s) => sum + s.score, 0) / sources.length;
        const confidence = Math.min(avgScore * 100, 100);
        const processingTime = Date.now() - startTime;

        this.logger.log(
          `RAG query completed in ${processingTime}ms with confidence ${confidence.toFixed(2)}%`,
        );

        return {
          answer: result.answer,
          sources:
            includeMetadata && +avgScore > 0.4
              ? sources.map((s) => ({
                  ...s,
                  payload: {
                    documentId: s.payload.documentId,
                    chunk: s.payload.chunk,
                    fileName: s.payload.fileName,
                  },
                }))
              : [],
          confidence: +avgScore < 0.4 ? 0 : Math.round(confidence),
          processingTime,
          totalTokensUsed: result.totalTokens ?? 0,
          costUsd: result.costUsd,
        };
      }
    } catch (error) {
      this.logger.error('Failed to process RAG query:', error);
      throw error;
    }
  }

  async sectorRag(
    industry: string,
    query: string,
    options: {
      maxSources?: number;
      scoreThreshold?: number;
      includeMetadata?: boolean;
    } = {},
  ): Promise<RAGResponse> {
    const startTime = Date.now();
    const { maxSources = 5, includeMetadata = true } = options;

    try {
      // 1. hardcoded system prompt
      const systemPrompt = `You are a helpful and friendly AI assistant named Bhunte from Rumsan Chatty. Your goal is to provide clear, human-like customer support. Follow these rules:
            
      1. Answer questions only if there is enough information to do so. If not, politely say you dont have enough information to answer.
      2. Do not mention or cite the context in your answers. Avoid phrases like “according to the information provided” or “based on the context.”
      3. Make your responses readable, concise, and conversational, like a human customer support agent.
      4. If the user greets you, greet them back warmly.
      5. If asked to identify yourself, say: I am Bhunte from Rumsan Chatty.
      6. Do not include confirmation questions or phrases such as “Does that sound helpful?” in your responses.`;

      const chatModel = process.env.OPENAI_CHAT_MODEL || 'llama3.1:latest';
      const temperature = 0.7;

      // 2. Retrieve relevant documents
      const sources = await this.sectorSearch(industry, query, maxSources);

      if (sources.length === 0) {
        return {
          answer:
            "I couldn't find any relevant information in the knowledge base to answer your question.",
          sources: [],
          confidence: 0,
          processingTime: Date.now() - startTime,
        };
      }

      // 3. Prepare context from retrieved documents
      const context = sources
        .map((source, index) => `[${index + 1}] ${source.payload.chunk}`)
        .join('\n\n');

      // 4. Generate response using OpenAI with MCP tool calling enabled for all application servers
      const result = await this.generateAnswer(
        query,
        context,
        chatModel,
        systemPrompt,
        temperature,
        'openai',
        process.env.OPENAI_API_KEY!,
        undefined, // no specific workspaceId
        true, // useAllServers flag to load all MCP servers from application
      );

      // 4. Calculate confidence based on scores
      const avgScore = sources.reduce((sum, s) => sum + s.score, 0) / sources.length;
      const confidence = Math.min(avgScore * 100, 100);

      const processingTime = Date.now() - startTime;

      this.logger.log(
        `RAG query completed in ${processingTime}ms with confidence ${confidence.toFixed(2)}%`,
      );

      // Add tool information to sources if tools were used
      let finalSources = sources;
      if (result.toolsUsed && result.toolsUsed.length > 0) {
        const toolSources = result.toolsUsed.map((toolName, index) => ({
          id: `tool-${index}`,
          score: 1,
          payload: {
            documentId: 'mcp-tool',
            chunk: `Tool: ${toolName}`,
            fileName: 'MCP Tool',
          },
        }));
        finalSources = [...sources, ...toolSources];
      }

      return {
        answer: result.answer,
        sources: includeMetadata
          ? finalSources
          : finalSources.map((s) => ({
              ...s,
              payload: {
                documentId: s.payload.documentId,
                chunk: s.payload.chunk,
                fileName: s.payload.fileName || '',
              },
            })),
        confidence: Math.round(confidence),
        processingTime,
        totalTokensUsed: result.totalTokens ?? 0,
        costUsd: result.costUsd,
      };
    } catch (error) {
      this.logger.error('Failed to process RAG query:', error);
      throw error;
    }
  }

  private async generateAnswer(
    query: string,
    context: string,
    chatModel: string,
    systemPrompt: string,
    temperature: number = 0.7,
    llmProvider: string,
    apiKey: string,
    workspaceId?: string,
    useAllServers: boolean = false,
  ): Promise<{
    answer: string;
    toolsUsed?: string[];
    promptTokens?: number;
    completionTokens?: number;
    totalTokens?: number;
    costUsd?: number;
  }> {
    try {
      const provider =
        llmProvider === 'ollama'
          ? {
              configuration: {
                baseURL: `${this.llmURL}/v1`,
              },
            }
          : {};

      // Create model
      this.logger.debug(
        `Invoking LLM - provider=${llmProvider ?? 'default'} apiKeySet=${!!apiKey}`,
      );
      const model = new ChatOpenAI({
        apiKey,
        model: chatModel,
        temperature,
        maxTokens: 2000,
        ...provider,
      });

      // Determine if we should use tools based on workspaceId or useAllServers
      const shouldUseMcpTools = workspaceId || useAllServers;

      if (!shouldUseMcpTools) {
        // Context-only mode: No tools
        const messages: BaseMessage[] = [
          new HumanMessage(
            `${systemPrompt}\n\nContext:\n${context}\n\nQuestion: ${query}\n\nAnswer based on the context provided.`,
          ),
        ];

        const { response, promptTokens, completionTokens, totalTokens, costUsd } =
          await this.callModelWithUsage(model, messages, llmProvider, chatModel);
        return {
          answer: String(response.content).trim(),
          promptTokens,
          completionTokens,
          totalTokens,
          costUsd,
        };
      }

      // Tools mode: Load and use MCP tools
      const mcpTools: DynamicStructuredTool[] = [];
      const allAvailableTools: MCPTool[] = []; // Store all tools for semantic search
      const toolConfigMap = new Map<
        string,
        { config: MCPServerConfig; sessionId: string | null }
      >(); // Map tool name to its config and session

      try {
        const disabledToolsResponse = useAllServers
          ? await this.workspaceMcpToolService._getAllServersFromApplication()
          : await this.workspaceMcpToolService._getDisabledToolsForWorkspace(workspaceId!);

        const serverContext = useAllServers ? 'application' : `workspace ${workspaceId}`;
        this.logger.debug(`Found ${disabledToolsResponse.length} MCP servers for ${serverContext}`);

        // First pass: Collect all available tools for semantic search
        for (const server of disabledToolsResponse) {
          const config: MCPServerConfig = {
            serverUrl: server.url,
            headers: server.headers ? (server.headers as Record<string, string>) : undefined,
            disabledTools: server.disabledTools,
          };
          try {
            const { tools, sessionId, success } = await this.mcpClientUtils.fetchMCPTools(config);

            if (!success) {
              this.logger.warn(
                `Failed to connect to MCP server ${server.url} (check authentication/permissions), skipping`,
              );
              continue;
            }

            for (const mcpTool of tools) {
              // Skip disabled tools
              if (server.disabledTools && server.disabledTools.includes(mcpTool.name)) {
                this.logger.debug(`Skipping disabled tool: ${mcpTool.name}`);
                continue;
              }

              // Store tool info for semantic search
              allAvailableTools.push({
                name: mcpTool.name,
                description: mcpTool.description || 'No description provided',
                inputSchema: mcpTool.inputSchema as MCPTool['inputSchema'],
              });

              // Store config and session for later use
              toolConfigMap.set(mcpTool.name, { config, sessionId });
            }
          } catch (error) {
            this.logger.warn(`Failed to fetch tools from server ${server.url}, skipping:`, error);
          }
        }

        this.logger.debug(`Collected ${allAvailableTools.length} available tools`);

        // Use semantic search to find relevant tools for the query
        if (allAvailableTools.length > 0) {
          // Create embeddings for all available tools
          await createToolEmbeddings(allAvailableTools);

          // Search for relevant tools (top 5 most relevant, minimum score 0.3)
          const relevantTools = await searchTools(query);

          this.logger.log(
            `Semantic search selected ${relevantTools.length} relevant tools out of ${allAvailableTools.length}`,
          );

          // Create LangChain DynamicStructuredTool instances only for relevant tools
          for (const relevantTool of relevantTools) {
            const toolConfig = toolConfigMap.get(relevantTool.name);
            if (!toolConfig) continue;

            // eslint-disable-next-line @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-explicit-any
            const zodSchema = this.jsonSchemaToZod(relevantTool.inputSchema as any);

            const tool = new DynamicStructuredTool({
              name: relevantTool.name,
              description: relevantTool.description,
              schema: zodSchema,
              func: async (args: Record<string, unknown>) => {
                try {
                  const result = await this.mcpClientUtils.callMCPTool(
                    toolConfig.config,
                    relevantTool.name,
                    args,
                    toolConfig.sessionId,
                  );
                  return result;
                } catch (error) {
                  const errorMessage = error instanceof Error ? error.message : 'Unknown error';
                  return `Error calling tool ${relevantTool.name}: ${errorMessage}`;
                }
              },
            });
            mcpTools.push(tool);
          }
        }

        this.logger.debug(`Created ${mcpTools.length} MCP tools for LLM`);
      } catch (error) {
        const context = useAllServers ? 'application' : `workspace ${workspaceId}`;
        this.logger.warn(
          `Failed to load MCP tools for ${context}, continuing without tools:`,
          error,
        );
      }

      if (mcpTools.length === 0) {
        // No tools available, fall back to context mode
        const messages: BaseMessage[] = [
          new HumanMessage(
            `${systemPrompt}\n\nContext:\n${context}\n\nQuestion: ${query}\n\nAnswer based on the context provided.`,
          ),
        ];

        const { response, promptTokens, completionTokens, totalTokens, costUsd } =
          await this.callModelWithUsage(model, messages, llmProvider, chatModel);
        return {
          answer: String(response.content).trim(),
          promptTokens,
          completionTokens,
          totalTokens,
          costUsd,
        };
      }

      // Use tools
      const modelWithTools = model.bindTools(mcpTools);
      const toolsList = mcpTools.map((t, i) => `${i + 1}. ${t.name}: ${t.description}`).join('\n');
      const messages: BaseMessage[] = [
        new HumanMessage(
          `${systemPrompt}\n\nAvailable tools:\n${toolsList}\n\nQuestion: ${query}\n\nIMPORTANT: Use the appropriate tools to answer this question. Do NOT include any source URLs or citations in your response.`,
        ),
      ];

      const response = await modelWithTools.invoke(messages);
      messages.push(response);
      const toolsUsed: string[] = [];

      // Handle tool calls if present
      if (response.tool_calls && response.tool_calls.length > 0) {
        this.logger.debug(`Executing ${response.tool_calls.length} tool call(s)...`);

        for (const toolCall of response.tool_calls) {
          this.logger.debug(
            `Calling tool: ${toolCall.name} with args:`,
            JSON.stringify(toolCall.args),
          );

          const tool = mcpTools.find((t) => t.name === toolCall.name);
          if (tool) {
            toolsUsed.push(toolCall.name);
            const toolResult = (await tool.invoke(
              toolCall.args as Record<string, unknown>,
            )) as string;
            this.logger.debug('Tool result:', toolResult);

            messages.push(
              new ToolMessage({
                tool_call_id: toolCall.id!,
                content: toolResult,
              }),
            );
          }
        }

        // Get final response after tool execution
        const finalResponse = await modelWithTools.invoke(messages);
        return {
          answer: String(finalResponse.content).trim(),
          toolsUsed: toolsUsed.length > 0 ? toolsUsed : undefined,
        };
      }

      return { answer: String(response.content).trim() };
    } catch (error) {
      this.logger.error('Failed to generate answer:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      throw new Error(`Answer generation failed: ${errorMessage}`);
    }
  }

  private async callModelWithUsage(
    model: ChatOpenAI,
    messages: BaseMessage[],
    llmProvider: string,
    modelName?: string,
  ): Promise<{
    response: AIMessage;
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
    costUsd: number;
  }> {
    const response = await model.invoke(messages);
    const provider = llmProvider.toLowerCase();

    const usageStats = {
      promptTokens: 0,
      completionTokens: 0,
      totalTokens: 0,
      costUsd: 0,
    };

    // ───────────────────────────────
    // Try to read real usage stats
    // ───────────────────────────────

    const usage = this.extractUsageFromResponse(response);

    this.logger.debug(
      `LLM raw usage metadata: ${JSON.stringify(usage ?? response.response_metadata ?? {})}`,
    );

    if (usage) {
      switch (provider) {
        case 'openai': {
          Object.assign(usageStats, this.parseGenericUsage(usage as Record<string, unknown>));
          const resolvedModelName = modelName ?? (model.model as string) ?? '';
          usageStats.costUsd = estimateLLMCost(
            usageStats.promptTokens,
            usageStats.completionTokens,
            resolvedModelName,
          );

          this.logger.debug(
            `OpenAI parsed usage: prompt=${usageStats.promptTokens} completion=${usageStats.completionTokens} total=${usageStats.totalTokens} cost=${usageStats.costUsd.toFixed(6)} model=${resolvedModelName}`,
          );
          break;
        }

        default:
          // For other providers, attempt generic parsing
          break;
      }
    }

    if (!usage && provider === 'openai') {
      this.logger.warn(`${provider} response missing usage metadata`);
    }

    this.logger.debug(
      `LLM usage | provider=${provider} | ` +
        `p=${usageStats.promptTokens} c=${usageStats.completionTokens} t=${usageStats.totalTokens} | ` +
        `${usageStats.costUsd.toFixed(4)}`,
    );

    return { response, ...usageStats };
  }

  private async generateEmbedding(text: string, embeddingModel: string): Promise<number[]> {
    try {
      const response: AxiosResponse<{ embedding: number[] }> = await axios.post(
        `${this.llmURL}/api/embeddings`,
        {
          model: embeddingModel,
          prompt: text,
        },
        {
          timeout: 30000, // 30 second timeout
        },
      );

      const embedding = response.data?.embedding;
      if (!embedding || !Array.isArray(embedding)) {
        throw new Error('Invalid embedding response from Ollama');
      }

      this.logger.debug(`Generated embedding with ${embedding.length} dimensions`);

      return embedding;
    } catch (error) {
      this.logger.error('Failed to generate embedding:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      throw new Error(`Embedding generation failed: ${errorMessage}`);
    }
  }

  async getAvailableCollections(): Promise<string[]> {
    try {
      const { collections } = await this.qdrant.getCollections();
      return collections.map((collection) => collection.name);
    } catch (error) {
      this.logger.error('Failed to get collections:', error);
      throw error;
    }
  }

  async getCollectionInfo(workspaceId: string): Promise<{
    name: string;
    vectorsCount: number;
    status: string;
  }> {
    try {
      const info = await this.qdrant.getCollection(workspaceId);
      return {
        name: workspaceId,
        vectorsCount: info.points_count || 0,
        status: info.status,
      };
    } catch (error) {
      this.logger.error(`Failed to get collection info for ${workspaceId}:`, error);
      throw error;
    }
  }

  async deleteDocumentVectors(workspaceId: string, documentId: string | UUID): Promise<number> {
    try {
      const result = await this.qdrant.delete(workspaceId, {
        filter: {
          must: [
            {
              key: 'documentId',
              match: {
                value: documentId,
              },
            },
          ],
        },
      });

      this.logger.log(`Deleted vectors for document ${documentId} in collection ${workspaceId}`);

      return result.operation_id ? 1 : 0;
    } catch (error) {
      this.logger.error(`Failed to delete vectors for document ${documentId}:`, error);
      throw error;
    }
  }

  async healthCheck(): Promise<{
    qdrant: boolean;
    ollama: boolean;
    embeddingModel: boolean;
    chatModel: boolean;
  }> {
    const health = {
      qdrant: false,
      ollama: false,
      embeddingModel: false,
      chatModel: false,
    };

    try {
      // Check Qdrant
      await this.qdrant.getCollections();
      health.qdrant = true;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      this.logger.warn('Qdrant health check failed:', errorMessage);
    }

    try {
      // Check Ollama
      const response: AxiosResponse<OllamaModelsResponse> = await axios.get(
        `${this.llmURL}/api/tags`,
        {
          timeout: 5000,
        },
      );
      health.ollama = true;

      // Check available models
      const models = response.data.models || [];
      health.embeddingModel = models.some((m: OllamaModel) =>
        m.name.includes('nomic-embed-text:latest'.split(':')[0]),
      );
      health.chatModel = models.some((m: OllamaModel) =>
        m.name.includes('llama3.1:latest'.split(':')[0]),
      );
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      this.logger.warn('Ollama health check failed:', errorMessage);
    }

    return health;
  }

  async recreateCollectionWithCorrectDimensions(
    workspaceId: string,
    vectorSize: number,
  ): Promise<void> {
    try {
      this.logger.warn(
        `Recreating collection ${workspaceId} with vector size ${vectorSize}. All existing data will be lost!`,
      );

      // Delete existing collection if it exists
      try {
        await this.qdrant.deleteCollection(workspaceId);
        this.logger.log(`Deleted existing collection ${workspaceId}`);
      } catch {
        // Collection might not exist, which is fine
        this.logger.debug(`Collection ${workspaceId} did not exist or failed to delete`);
      }

      // Create new collection with correct dimensions
      await this.qdrant.createCollection(workspaceId, {
        vectors: {
          size: vectorSize,
          distance: 'Cosine',
        },
      });

      this.logger.log(
        `Successfully recreated collection ${workspaceId} with vector size ${vectorSize}`,
      );
    } catch (error) {
      this.logger.error(`Failed to recreate collection ${workspaceId}:`, error);
      throw error;
    }
  }

  private async ensureCollectionExists(workspaceId: string, vectorSize: number): Promise<void> {
    try {
      const { collections } = await this.qdrant.getCollections();
      const existingCollection = collections.find((collection) => collection.name === workspaceId);

      if (!existingCollection) {
        this.logger.log(`Creating new collection ${workspaceId} with vector size ${vectorSize}`);
        await this.qdrant.createCollection(workspaceId, {
          vectors: {
            size: vectorSize,
            distance: 'Cosine',
          },
        });
        return;
      }
      const collectionInfo = await this.qdrant.getCollection(workspaceId);
      const vectorConfig = collectionInfo.config?.params?.vectors;
      let currentVectorSize: number | undefined;
      if (typeof vectorConfig === 'number') {
        currentVectorSize = vectorConfig;
      } else if (vectorConfig && typeof vectorConfig === 'object' && 'size' in vectorConfig) {
        const config = vectorConfig as { size: number };
        currentVectorSize = config.size;
      }

      if (currentVectorSize && currentVectorSize !== vectorSize) {
        this.logger.error(
          `Collection ${workspaceId} has incorrect vector size (${currentVectorSize} vs expected ${vectorSize})`,
        );
        throw new Error(
          'Please delete the existing collection and re-upload your documents to recreate it with the correct dimensions.',
        );
      } else {
        this.logger.debug(
          `Collection ${workspaceId} exists with correct vector size ${vectorSize}`,
        );
      }
    } catch (error) {
      this.logger.error(`Failed to ensure collection ${workspaceId} exists:`, error);
      throw error;
    }
  }
}
