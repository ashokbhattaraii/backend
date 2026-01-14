import { Injectable, Logger, HttpException, HttpStatus } from '@nestjs/common';
import { QdrantClient } from '@qdrant/js-client-rest';
import axios, { AxiosResponse, AxiosError } from 'axios';
import * as fs from 'fs';
import * as pdfParse from 'pdf-parse';
import { PrismaService } from '@prisma/prisma.service';
import { chunkText } from '../../utils/chunking';
import { createHash } from 'crypto';
import { UUID } from 'node:crypto';

interface OllamaEmbeddingResponse {
  embedding: number[];
}

@Injectable()
export class EmbeddingService {
  private readonly logger = new Logger(EmbeddingService.name);
  private readonly qdrant = new QdrantClient({
    url: process.env.QDRANT_URL || 'http://localhost:6333',
    apiKey: process.env.QDRANT_API_KEY,
    checkCompatibility: false,
  });
  private readonly ollamaUrl = process.env.OLLAMA_URL || 'http://localhost:11434';
  private readonly defaultEmbeddingModel = process.env.EMBEDDING_MODEL || 'nomic-embed-text:latest';

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Get the embedding model for a specific workspace
   * @param workspaceId Workspace ID
   * @returns Embedding model name
   */
  private async getEmbeddingModelForOrg(workspaceId: string): Promise<string> {
    try {
      const workspaceSettings = await this.prisma.workspaceSettings.findFirst({
        where: { workspaceId },
        select: { embeddingModel: true },
      });

      if (workspaceSettings?.embeddingModel) {
        this.logger.debug(
          `Using org-specific embedding model: ${workspaceSettings.embeddingModel}`,
        );
        return workspaceSettings.embeddingModel;
      }

      this.logger.debug(
        `No org-specific embedding model found, using default: ${this.defaultEmbeddingModel}`,
      );
      return this.defaultEmbeddingModel;
    } catch (error) {
      this.logger.warn(
        `Failed to fetch workspace settings for ${workspaceId}, using default embedding model:`,
        error,
      );
      return this.defaultEmbeddingModel;
    }
  }

  async embedPdfAndStore(
    workspaceId: string,
    filePath: string,
    documentId: string,
    meta?: Record<string, unknown>,
  ): Promise<void> {
    try {
      // 0. Get workspace-specific embedding model
      const embeddingModel = await this.getEmbeddingModelForOrg(workspaceId);
      this.logger.log(`Using embedding model: ${embeddingModel} for org: ${workspaceId}`);

      // 1. Read and parse PDF
      this.logger.log(`Starting PDF embedding for document ${documentId}`);

      if (!fs.existsSync(filePath)) {
        const error = new HttpException(
          `PDF file not found at path: ${filePath}`,
          HttpStatus.NOT_FOUND,
        );
        this.logger.error(`PDF file not found: ${filePath}`);
        throw error;
      }

      let dataBuffer: Buffer;
      try {
        dataBuffer = fs.readFileSync(filePath);
      } catch (fileError) {
        const errorMessage = fileError instanceof Error ? fileError.message : 'Unknown file error';
        const error = new HttpException(
          `Failed to read PDF file: ${errorMessage}`,
          HttpStatus.INTERNAL_SERVER_ERROR,
        );
        this.logger.error(`File read error: ${errorMessage}`);
        throw error;
      }

      const pdfParseFn = pdfParse as unknown as (input: Buffer) => Promise<{ text: string }>;

      let pdfData: { text: string };
      try {
        pdfData = await pdfParseFn(dataBuffer);
        if (!pdfData || typeof pdfData.text !== 'string' || !pdfData.text.trim()) {
          const error = new HttpException(
            'PDF appears to be empty or contains no extractable text',
            HttpStatus.BAD_REQUEST,
          );
          this.logger.error('PDF parsing resulted in empty text');
          throw error;
        }
      } catch (parseError) {
        const errorMessage =
          parseError instanceof Error ? parseError.message : 'Unknown parsing error';
        const error = new HttpException(
          `Failed to parse PDF: ${errorMessage}`,
          HttpStatus.BAD_REQUEST,
        );
        this.logger.error(`PDF parsing error: ${errorMessage}`);
        throw error;
      }

      const text: string = pdfData.text;
      this.logger.log(`Extracted ${text.length} characters from PDF`);

      const chunks: string[] = chunkText(text);
      if (!chunks.length) {
        const error = new HttpException(
          'No text chunks could be generated from PDF content',
          HttpStatus.BAD_REQUEST,
        );
        this.logger.error('No text chunks found in PDF');
        throw error;
      }

      this.logger.log(`Generated ${chunks.length} text chunks`);

      // 3. Get embeddings for each chunk
      const embeddings: number[][] = [];
      try {
        for (let i = 0; i < chunks.length; i++) {
          const chunk = chunks[i];
          this.logger.debug(`Processing chunk ${i + 1}/${chunks.length}`);

          try {
            const response: AxiosResponse<OllamaEmbeddingResponse> = await axios.post(
              `${this.ollamaUrl}/api/embeddings`,
              {
                model: embeddingModel,
                prompt: chunk,
              },
            );

            if (!response.data || !Array.isArray(response.data.embedding)) {
              const error = new HttpException(
                `Invalid embedding response for chunk ${i + 1}`,
                HttpStatus.INTERNAL_SERVER_ERROR,
              );
              this.logger.error(`No embedding returned from Ollama for chunk ${i + 1}`);
              throw error;
            }

            embeddings.push(response.data.embedding);
          } catch (embeddingError) {
            if (embeddingError instanceof AxiosError) {
              const error = new HttpException(
                `Ollama embedding service error: ${embeddingError.message}. Please check if Ollama is running and the model '${embeddingModel}' is available.`,
                HttpStatus.SERVICE_UNAVAILABLE,
              );
              this.logger.error(`Ollama API error: ${embeddingError.message}`);
              throw error;
            }
            throw embeddingError;
          }
        }
      } catch (error) {
        if (error instanceof HttpException) {
          throw error;
        }
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        const httpError = new HttpException(
          `Failed to generate embeddings: ${errorMessage}`,
          HttpStatus.INTERNAL_SERVER_ERROR,
        );
        this.logger.error(`Embedding generation failed: ${errorMessage}`);
        throw httpError;
      }

      this.logger.log(`Generated ${embeddings.length} embeddings`);

      // 4. Store in Qdrant
      try {
        // Generate unique numeric IDs using hash to avoid collisions
        const points = embeddings.map((vector: number[], idx: number) => {
          // Create hash from documentId + index and convert to positive integer
          const hash = createHash('sha256').update(`${documentId}-${idx}`).digest('hex');
          // Use first 12 hex chars to stay within JS safe integer range (2^53-1)
          const uniqueId = parseInt(hash.substring(0, 12), 16);

          return {
            id: uniqueId,
            vector,
            payload: meta
              ? { documentId, chunk: chunks[idx], ...meta }
              : { documentId, chunk: chunks[idx] },
          };
        });

        // Check if collection exists, create if not
        const { collections } = await this.qdrant.getCollections();
        const isTenantCollectionPresent: boolean = collections.some(
          (tenant) => tenant.name === workspaceId,
        );

        if (!isTenantCollectionPresent) {
          // Use the actual embedding dimension from the first embedding
          const vectorSize = embeddings[0]?.length || 768;
          this.logger.log(`Creating collection ${workspaceId} with vector size ${vectorSize}`);
          await this.qdrant.createCollection(workspaceId, {
            vectors: {
              size: vectorSize,
              distance: 'Cosine',
            },
          });
        }

        await this.qdrant.upsert(workspaceId, { points });
        this.logger.log(
          `Successfully stored ${points.length} embeddings for document ${documentId}`,
        );
      } catch (qdrantError) {
        const errorMessage =
          qdrantError instanceof Error ? qdrantError.message : 'Unknown vector DB error';
        const error = new HttpException(
          `Failed to store embeddings in vector database: ${errorMessage}`,
          HttpStatus.INTERNAL_SERVER_ERROR,
        );
        this.logger.error(`Qdrant storage error: ${errorMessage}`);
        throw error;
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(`Embedding process failed for document ${documentId}:`, errorMessage);

      // If it's already an HttpException, just re-throw it
      if (error instanceof HttpException) {
        throw error;
      }

      // For any other unexpected errors
      throw new HttpException(
        `Unexpected error during embedding process: ${errorMessage}`,
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * Remove embeddings for a specific document from Qdrant
   * @param workspaceId Workspace ID
   * @param documentId Document ID to remove embeddings for
   */
  async removeDocumentEmbeddings(workspaceId: string, documentId: string | UUID): Promise<void> {
    try {
      this.logger.log(
        `Starting removal of embeddings for document ${documentId} in org ${workspaceId}`,
      );

      // Check if collection exists
      const { collections } = await this.qdrant.getCollections();
      const isTenantCollectionPresent: boolean = collections.some(
        (tenant) => tenant.name === workspaceId,
      );

      if (!isTenantCollectionPresent) {
        this.logger.warn(`Collection ${workspaceId} does not exist. No embeddings to remove.`);
        return;
      }

      // Delete points with the specific documentId from the collection
      const deleteResult = await this.qdrant.delete(workspaceId, {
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
        `Successfully removed embeddings for document ${documentId}. Operation ID: ${deleteResult.operation_id}`,
      );
    } catch (qdrantError) {
      const errorMessage =
        qdrantError instanceof Error ? qdrantError.message : 'Unknown vector DB error';
      const error = new HttpException(
        `Failed to remove embeddings from vector database: ${errorMessage}`,
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
      this.logger.error(`Qdrant removal error for document ${documentId}:`, errorMessage);
      throw error;
    }
  }

  async _deleteEntireCollection(workspaceId: string): Promise<void> {
    try {
      await this.qdrant.deleteCollection(workspaceId);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      throw new HttpException(
        `Failed to delete collection: ${errorMessage}`,
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /*
Embed Url and Store
 */
  async embedWebContentAndStore(
    workspaceId: string,
    url: string,
    content: string,
    documentId: UUID,
    meta?: Record<string, unknown>,
  ): Promise<void> {
    try {
      const embeddingModel = await this.getEmbeddingModelForOrg(workspaceId);
      this.logger.log(`Using embedding model: ${embeddingModel} for workspace: ${workspaceId}`);

      this.logger.log(`Starting web content embedding for document ${documentId} from URL: ${url}`);

      if (!content || typeof content !== 'string' || !content.trim()) {
        const error = new HttpException(
          'Web scraped content is empty or invalid',
          HttpStatus.BAD_REQUEST,
        );
        this.logger.error(`Empty or invalid content for URL: ${url}`);
        throw error;
      }

      this.logger.log(`Received ${content.length} characters of scraped content`);

      const chunks: string[] = chunkText(content);
      if (!chunks.length) {
        const error = new HttpException(
          'No text chunks could be generated from web content',
          HttpStatus.BAD_REQUEST,
        );
        this.logger.error('No text chunks found in web content');
        throw error;
      }

      this.logger.log(`Generated ${chunks.length} text chunks`);

      const embeddings: number[][] = [];
      try {
        for (let i = 0; i < chunks.length; i++) {
          const chunk = chunks[i];
          this.logger.debug(`Processing chunk ${i + 1}/${chunks.length}`);

          try {
            const response: AxiosResponse<OllamaEmbeddingResponse> = await axios.post(
              `${this.ollamaUrl}/api/embeddings`,
              {
                model: embeddingModel,
                prompt: chunk,
              },
            );

            if (!response.data || !Array.isArray(response.data.embedding)) {
              const error = new HttpException(
                `Invalid embedding response for chunk ${i + 1}`,
                HttpStatus.INTERNAL_SERVER_ERROR,
              );
              this.logger.error(`No embedding returned from Ollama for chunk ${i + 1}`);
              throw error;
            }

            embeddings.push(response.data.embedding);
          } catch (embeddingError) {
            if (embeddingError instanceof AxiosError) {
              const error = new HttpException(
                `Ollama embedding service error: ${embeddingError.message}. Please check if Ollama is running and the model '${embeddingModel}' is available.`,
                HttpStatus.SERVICE_UNAVAILABLE,
              );
              this.logger.error(`Ollama API error: ${embeddingError.message}`);
              throw error;
            }
            throw embeddingError;
          }
        }
      } catch (error) {
        if (error instanceof HttpException) {
          throw error;
        }
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        const httpError = new HttpException(
          `Failed to generate embeddings: ${errorMessage}`,
          HttpStatus.INTERNAL_SERVER_ERROR,
        );
        this.logger.error(`Embedding generation failed: ${errorMessage}`);
        throw httpError;
      }

      this.logger.log(`Generated ${embeddings.length} embeddings`);

      try {
        const points = embeddings.map((vector: number[], idx: number) => {
          const hash = createHash('sha256').update(`${documentId}-${idx}`).digest('hex');
          const uniqueId = parseInt(hash.substring(0, 12), 16);

          return {
            id: uniqueId,
            vector,
            payload: meta
              ? { documentId, url, content: chunks[idx], ...meta }
              : { documentId, url, content: chunks[idx] },
          };
        });

        const { collections } = await this.qdrant.getCollections();
        const isTenantCollectionPresent: boolean = collections.some(
          (tenant) => tenant.name === workspaceId,
        );

        if (!isTenantCollectionPresent) {
          const vectorSize = embeddings[0]?.length || 768;
          this.logger.log(`Creating collection ${workspaceId} with vector size ${vectorSize}`);
          await this.qdrant.createCollection(workspaceId, {
            vectors: {
              size: vectorSize,
              distance: 'Cosine',
            },
          });
        }

        await this.qdrant.upsert(workspaceId, { points });
        this.logger.log(
          `Successfully stored ${points.length} embeddings for document ${documentId} from URL: ${url}`,
        );
      } catch (qdrantError) {
        const errorMessage =
          qdrantError instanceof Error ? qdrantError.message : 'Unknown vector DB error';
        const stackTrace =
          qdrantError instanceof Error ? qdrantError.stack : 'No stack trace available';
        const error = new HttpException(
          `Failed to store embeddings in vector database: ${errorMessage}`,
          HttpStatus.INTERNAL_SERVER_ERROR,
        );
        this.logger.error(`Qdrant storage error: ${errorMessage}`, stackTrace);
        throw error;
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(`Embedding process failed for document ${documentId}:`, errorMessage);

      if (error instanceof HttpException) {
        throw error;
      }

      throw new HttpException(
        `Unexpected error during embedding process: ${errorMessage}`,
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  // commented
  // async embedWebdocs(
  //   workspaceId: string,
  //   content: string,
  //   url: string,
  //   meta?: Record<string, unknown>,
  // ): Promise<void> {
  //   const embeddingModel = await this.getEmbeddingModelForOrg(workspaceId);

  //   const chunks: string[] = chunkText(content);
  //   if (!chunks.length) {
  //     const error = new HttpException(
  //       'No text chunks could be generated from PDF content',
  //       HttpStatus.BAD_REQUEST,
  //     );
  //     this.logger.error('No text chunks found in PDF');
  //     throw error;
  //   }

  //   this.logger.log(`Generated ${chunks.length} text chunks`);

  //   // 3. Get embeddings for each chunk
  //   const embeddings: number[][] = [];
  //   try {
  //     for (let i = 0; i < chunks.length; i++) {
  //       const chunk = chunks[i];
  //       this.logger.debug(`Processing chunk ${i + 1}/${chunks.length}`);

  //       try {
  //         const response: AxiosResponse<OllamaEmbeddingResponse> = await axios.post(
  //           `${this.ollamaUrl}/api/embeddings`,
  //           {
  //             model: embeddingModel,
  //             prompt: chunk,
  //           },
  //         );

  //         if (!response.data || !Array.isArray(response.data.embedding)) {
  //           const error = new HttpException(
  //             `Invalid embedding response for chunk ${i + 1}`,
  //             HttpStatus.INTERNAL_SERVER_ERROR,
  //           );
  //           this.logger.error(`No embedding returned from Ollama for chunk ${i + 1}`);
  //           throw error;
  //         }

  //         embeddings.push(response.data.embedding);
  //       } catch (embeddingError) {
  //         if (embeddingError instanceof AxiosError) {
  //           const error = new HttpException(
  //             `Ollama embedding service error: ${embeddingError.message}. Please check if Ollama is running and the model '${embeddingModel}' is available.`,
  //             HttpStatus.SERVICE_UNAVAILABLE,
  //           );
  //           this.logger.error(`Ollama API error: ${embeddingError.message}`);
  //           throw error;
  //         }
  //         throw embeddingError;
  //       }
  //     }
  //   } catch (error) {
  //     if (error instanceof HttpException) {
  //       throw error;
  //     }
  //     const errorMessage = error instanceof Error ? error.message : 'Unknown error';
  //     const httpError = new HttpException(
  //       `Failed to generate embeddings: ${errorMessage}`,
  //       HttpStatus.INTERNAL_SERVER_ERROR,
  //     );
  //     this.logger.error(`Embedding generation failed: ${errorMessage}`);
  //     throw httpError;
  //   }
  //   this.logger.log(`Generated ${embeddings.length} embeddings`);
  //   // 4. Store in Qdrant
  //   try {
  //     // Generate unique numeric IDs using hash to avoid collisions
  //     const points = embeddings.map((vector: number[], idx: number) => {
  //       // Create hash from url + index and convert to positive integer
  //       const hash = createHash('sha256').update(`${url}-${idx}`).digest('hex');
  //       // Use first 12 hex chars to stay within JS safe integer range (2^53-1)
  //       const uniqueId = parseInt(hash.substring(0, 12), 16);

  //       return {
  //         id: uniqueId,
  //         vector,
  //         payload: meta ? { url, chunk: chunks[idx], ...meta } : { url, chunk: chunks[idx] },
  //       };
  //     });

  //     // Check if collection exists, create if not
  //     const { collections } = await this.qdrant.getCollections();
  //     const isTenantCollectionPresent: boolean = collections.some(
  //       (tenant) => tenant.name === workspaceId,
  //     );

  //     if (!isTenantCollectionPresent) {
  //       // Use the actual embedding dimension from the first embedding
  //       const vectorSize = embeddings[0]?.length || 768;
  //       this.logger.log(`Creating collection ${workspaceId} with vector size ${vectorSize}`);
  //       await this.qdrant.createCollection(workspaceId, {
  //         vectors: {
  //           size: vectorSize,
  //           distance: 'Cosine',
  //         },
  //       });
  //     }

  //     await this.qdrant.upsert(workspaceId, { points });
  //     this.logger.log(`Successfully stored ${points.length} embeddings for document ${url}`);
  //   } catch (qdrantError) {
  //     const errorMessage =
  //       qdrantError instanceof Error ? qdrantError.message : 'Unknown vector DB error';
  //     const error = new HttpException(
  //       `Failed to store embeddings in vector database: ${errorMessage}`,
  //       HttpStatus.INTERNAL_SERVER_ERROR,
  //     );
  //     this.logger.error(`Qdrant storage error: ${errorMessage}`);
  //     throw error;
  //   }
  // }
}
