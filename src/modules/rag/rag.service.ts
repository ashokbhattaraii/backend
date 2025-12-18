import { Injectable, Logger } from '@nestjs/common';
import { QdrantClient } from '@qdrant/js-client-rest';
import axios, { AxiosResponse } from 'axios';
import OpenAI from 'openai';
import { PrismaService } from '@prisma/prisma.service';

export interface SearchResult {
  id: string | number;
  score: number;
  payload: {
    documentId: string;
    chunk: string;
    fileName: string;
    [key: string]: any;
  };
}

export interface RAGResponse {
  answer: string;
  sources: SearchResult[];
  confidence: number;
  processingTime: number;
}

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
  private readonly logger = new Logger(RAGService.name);
  private readonly qdrant = new QdrantClient({
    url: process.env.QDRANT_URL,
    apiKey: process.env.QDRANT_API_KEY,
    checkCompatibility: false,
  });
  private readonly llmURL = process.env.OLLAMA_URL;
  private readonly openai: OpenAI;

  constructor(private readonly prisma: PrismaService) {
    this.openai = new OpenAI({
      baseURL: `${this.llmURL}/v1`,
      apiKey: 'ollama',
    });
  }

  private async getOrgSpecificSettings(workspaceId: string): Promise<{
    embeddingModel: string;
    chatModel: string;
    temperature: number;
    systemPrompt: string;
  }> {
    try {
      const workspaceSettings = await this.prisma.workspaceSettings.findFirst({
        where: { workspaceId },
      });

      const embeddingModel =
        workspaceSettings?.embeddingModel || 'nomic-embed-text:latest';
      const chatModel = workspaceSettings?.llmModel || 'llama3.1:latest';
      const temperature = workspaceSettings?.temperature || 0.7;
      const systemPrompt =
        workspaceSettings?.systemPrompt ||
        'You are a helpful AI assistant that answers questions based on the provided context. Follow these guidelines:\n1. Use only the information provided in the context below\n2. If you cannot find relevant information in the context, say so clearly\n3. Be concise but comprehensive in your answers\n4. Cite specific parts of the context when possible\n5. If the context is insufficient, explain what additional information would be helpful';

      this.logger.debug(
        `Using models for org ${workspaceId}: embedding=${embeddingModel}, chat=${chatModel}`,
      );

      return {
        embeddingModel,
        chatModel,
        temperature,
        systemPrompt,
      };
    } catch (error) {
      this.logger.warn(
        `Failed to fetch org settings for ${workspaceId}, using defaults:`,
        error,
      );
      return {
        embeddingModel: 'nomic-embed-text:latest',
        chatModel: 'llama3.1:latest',
        systemPrompt:
          'You are a helpful AI assistant that answers questions based on the provided context. Follow these guidelines:\n1. Use only the information provided in the context below\n2. If you cannot find relevant information in the context, say so clearly\n3. Be concise but comprehensive in your answers\n4. Cite specific parts of the context when possible\n5. If the context is insufficient, explain what additional information would be helpful',
        temperature: 0.7,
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
      const queryEmbedding = await this.generateEmbedding(
        query,
        embeddingModel,
      );

      // 4. Ensure workspace collection exists and has correct dimensions
      await this.ensureCollectionExists(workspaceId, queryEmbedding.length);

      // 5. Search in workspace collection
      const workspaceSearchResult = await this.qdrant.search(workspaceId, {
        vector: queryEmbedding,
        limit,
        with_payload: true,
      });

      let allResults: SearchResult[] = workspaceSearchResult.map((result) => ({
        id: result.id,
        score: result.score || 0,
        payload: result.payload as SearchResult['payload'],
      }));

      // 6. If organization has a sector, search sector collection

      const sector: string | null | undefined =
        workspace.sector ?? workspace.organization?.sector;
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

          const sectorResults: SearchResult[] = sectorSearchResult.map(
            (result) => ({
              id: result.id,
              score: result.score || 0,
              payload: result.payload as SearchResult['payload'],
            }),
          );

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

          const disabledDocIds = new Set(
            disabledDocs.map((doc) => doc.documentId),
          );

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
      const { chatModel, systemPrompt, temperature } =
        await this.getOrgSpecificSettings(workspaceId);

      // 2. Retrieve relevant documents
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
      // 3. Prepare context from retrieved documents
      const context = sources
        .map((source, index) => `[${index + 1}] ${source.payload.chunk}`)
        .join('\n\n');
      // 4. Generate response using Ollama with org-specific chat model
      const answer = await this.generateAnswer(
        query,
        context,
        chatModel,
        systemPrompt,
        temperature,
      );
      // 5. Calculate confidence based on scores
      const avgScore =
        sources.reduce((sum, s) => sum + s.score, 0) / sources.length;
      const confidence = Math.min(avgScore * 100, 100);
      const processingTime = Date.now() - startTime;
      this.logger.log(
        `RAG query completed in ${processingTime}ms with confidence ${confidence.toFixed(2)}%`,
      );
      return {
        answer,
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
      };
    } catch (error) {
      this.logger.error('Failed to process RAG query:', error);
      throw error;
    }
  }

  async sectorSearch(
    industry: string,
    query: string,
    limit: number = 5,
  ): Promise<SearchResult[]> {
    const startTime = Date.now();

    try {
      // 1. Get workspace-specific models
      const embeddingModel = 'nomic-embed-text:latest';

      // 2. Generate embedding for the query using org-specific model
      const queryEmbedding = await this.generateEmbedding(
        query,
        embeddingModel,
      );

      // 2. Ensure collection exists and has correct dimensions
      await this.ensureCollectionExists(industry, queryEmbedding.length);

      // 3. Search in Qdrant
      const searchResult = await this.qdrant.search(industry, {
        vector: queryEmbedding,
        limit,
        with_payload: true,
      });

      const results: SearchResult[] = searchResult.map((result) => ({
        id: result.id,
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

      const chatModel = 'llama3.1:latest';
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

      // 4. Generate response using Ollama with org-specific chat model
      const answer = await this.generateAnswer(
        query,
        context,
        chatModel,
        systemPrompt,
        temperature,
      );

      // 4. Calculate confidence based on scores
      const avgScore =
        sources.reduce((sum, s) => sum + s.score, 0) / sources.length;
      const confidence = Math.min(avgScore * 100, 100);

      const processingTime = Date.now() - startTime;

      this.logger.log(
        `RAG query completed in ${processingTime}ms with confidence ${confidence.toFixed(2)}%`,
      );

      return {
        answer,
        sources: includeMetadata
          ? sources
          : sources.map((s) => ({
              ...s,
              payload: {
                documentId: s.payload.documentId,
                chunk: s.payload.chunk,
                fileName: s.payload.fileName || '',
              },
            })),
        confidence: Math.round(confidence),
        processingTime,
      };
    } catch (error) {
      this.logger.error('Failed to process RAG query:', error);
      throw error;
    }
  }

  private async generateEmbedding(
    text: string,
    embeddingModel: string,
  ): Promise<number[]> {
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

      this.logger.debug(
        `Generated embedding with ${embedding.length} dimensions`,
      );

      return embedding;
    } catch (error) {
      this.logger.error('Failed to generate embedding:', error);
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      throw new Error(`Embedding generation failed: ${errorMessage}`);
    }
  }

  private async generateAnswer(
    query: string,
    context: string,
    chatModel: string,
    systemPrompt: string,
    temperature: number = 0.7,
  ): Promise<string> {
    try {
      const completion = await this.openai.chat.completions.create({
        model: chatModel,
        messages: [
          {
            role: 'system',
            content: systemPrompt,
          },
          {
            role: 'user',
            content: `Context:\n${context}\n\nQuestion: ${query}\n\nPlease provide a clear and accurate answer based on the above context.`,
          },
        ],
        temperature,
        top_p: 0.9,
        max_tokens: 2000,
        stream: false,
      });

      const answer = completion.choices[0]?.message?.content;
      if (!answer) {
        throw new Error('No response generated from OpenAI chat model');
      }

      return answer.trim();
    } catch (error) {
      this.logger.error('Failed to generate answer:', error);
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      throw new Error(`Answer generation failed: ${errorMessage}`);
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
      this.logger.error(
        `Failed to get collection info for ${workspaceId}:`,
        error,
      );
      throw error;
    }
  }

  async deleteDocumentVectors(
    workspaceId: string,
    documentId: string,
  ): Promise<number> {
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

      this.logger.log(
        `Deleted vectors for document ${documentId} in collection ${workspaceId}`,
      );

      return result.operation_id ? 1 : 0;
    } catch (error) {
      this.logger.error(
        `Failed to delete vectors for document ${documentId}:`,
        error,
      );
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
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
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
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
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
        this.logger.debug(
          `Collection ${workspaceId} did not exist or failed to delete`,
        );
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

  private async ensureCollectionExists(
    workspaceId: string,
    vectorSize: number,
  ): Promise<void> {
    try {
      const { collections } = await this.qdrant.getCollections();
      const existingCollection = collections.find(
        (collection) => collection.name === workspaceId,
      );

      if (!existingCollection) {
        // Collection doesn't exist, create it
        this.logger.log(
          `Creating new collection ${workspaceId} with vector size ${vectorSize}`,
        );
        await this.qdrant.createCollection(workspaceId, {
          vectors: {
            size: vectorSize,
            distance: 'Cosine',
          },
        });
        return;
      }

      // Check if existing collection has correct dimensions
      const collectionInfo = await this.qdrant.getCollection(workspaceId);
      const vectorConfig = collectionInfo.config?.params?.vectors;

      // Handle both simple size number and complex vector config
      let currentVectorSize: number | undefined;
      if (typeof vectorConfig === 'number') {
        currentVectorSize = vectorConfig;
      } else if (
        vectorConfig &&
        typeof vectorConfig === 'object' &&
        'size' in vectorConfig
      ) {
        const config = vectorConfig as { size: number };
        currentVectorSize = config.size;
      }

      if (currentVectorSize && currentVectorSize !== vectorSize) {
        this.logger.warn(
          `Collection ${workspaceId} has incorrect vector size (${currentVectorSize} vs expected ${vectorSize}). This may cause search errors.`,
        );
        // Note: We don't automatically recreate the collection as it would lose data
        // Users should manually delete and recreate if needed
      } else {
        this.logger.debug(
          `Collection ${workspaceId} exists with correct vector size ${vectorSize}`,
        );
      }
    } catch (error) {
      this.logger.error(
        `Failed to ensure collection ${workspaceId} exists:`,
        error,
      );
      throw error;
    }
  }
}
