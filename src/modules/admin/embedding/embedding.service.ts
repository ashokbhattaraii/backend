import { Injectable, Logger, HttpException, HttpStatus } from '@nestjs/common';
import { QdrantClient } from '@qdrant/js-client-rest';
import axios, { AxiosResponse, AxiosError } from 'axios';
import * as fs from 'fs';
import * as pdfParse from 'pdf-parse';
import { PrismaService } from 'src/prisma/prisma.service';

interface OllamaEmbeddingResponse {
  embedding: number[];
}

@Injectable()
export class AdminEmbeddingService {
  private readonly logger = new Logger(AdminEmbeddingService.name);
  private readonly qdrant = new QdrantClient({
    url: process.env.QDRANT_URL || 'http://localhost:6333',
    apiKey: process.env.QDRANT_API_KEY,
    checkCompatibility: false,
  });
  private readonly ollamaUrl =
    process.env.OLLAMA_URL || 'http://localhost:11434';
  private readonly defaultEmbeddingModel =
    process.env.EMBEDDING_MODEL || 'nomic-embed-text:latest';

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Get the embedding model for a specific organization
   * @param orgId Organization ID
   * @returns Embedding model name
   */
  private async getEmbeddingModelForOrg(orgId: string): Promise<string> {
    try {
      const orgSettings = await this.prisma.orgSettings.findFirst({
        where: { orgId },
        select: { embeddingModel: true },
      });

      if (orgSettings?.embeddingModel) {
        this.logger.debug(
          `Using org-specific embedding model: ${orgSettings.embeddingModel}`,
        );
        return orgSettings.embeddingModel;
      }

      this.logger.debug(
        `No org-specific embedding model found, using default: ${this.defaultEmbeddingModel}`,
      );
      return this.defaultEmbeddingModel;
    } catch (error) {
      this.logger.warn(
        `Failed to fetch org settings for ${orgId}, using default embedding model:`,
        error,
      );
      return this.defaultEmbeddingModel;
    }
  }

  /**
   * Helper to derive and sanitize industry/collection name.
   */
  private deriveCollectionName(filePath: string, meta?: Record<string, any>, orgId?: string): string {
    // 1. Prefer explicit industry in meta
    let rawindustry:
      | undefined
      | string = meta?.industry as unknown as string | undefined;

    // 2. Else try to extract from path like uploads/<industry>/...
    if (!rawindustry && typeof filePath === 'string') {
      const parts = filePath.split('/').filter(Boolean);
      if (parts.length >= 2 && parts[0] === 'uploads') {
        rawindustry = parts[1];
      }
    }

    // 3. Else fallback to orgId if available
    if (!rawindustry && orgId) {
      rawindustry = orgId;
    }

    // 4. Final fallback
    if (!rawindustry) {
      rawindustry = 'misc';
    }

    // Sanitize: lowercase, allow letters, numbers, hyphen and underscore
    const sanitized = String(rawindustry)
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .substring(0, 100);

    return sanitized || 'misc';
  }

  async embedPdfAndStore(
    orgId: string,
    filePath: string,
    documentId: string,
    meta?: Record<string, any>,
  ): Promise<void> {
    try {
      // 0. Get organization-specific embedding model
      const effectiveOrgId = orgId; // keep orgId available but do not use it as collection name directly
      const embeddingModel = orgId
        ? await this.getEmbeddingModelForOrg(orgId)
        : this.defaultEmbeddingModel;
      this.logger.log(
        `Using embedding model: ${embeddingModel} for org: ${effectiveOrgId}`,
      );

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
      } catch (fileError: any) {
        const errorMessage =
          fileError instanceof Error ? fileError.message : 'Unknown file error';
        const error = new HttpException(
          `Failed to read PDF file: ${errorMessage}`,
          HttpStatus.INTERNAL_SERVER_ERROR,
        );
        this.logger.error(`File read error: ${errorMessage}`);
        throw error;
      }

      const pdfParseFn = pdfParse as unknown as (
        input: Buffer,
      ) => Promise<{ text: string }>;

      let pdfData: { text: string };
      try {
        pdfData = await pdfParseFn(dataBuffer);
        if (
          !pdfData ||
          typeof pdfData.text !== 'string' ||
          !pdfData.text.trim()
        ) {
          const error = new HttpException(
            'PDF appears to be empty or contains no extractable text',
            HttpStatus.BAD_REQUEST,
          );
          this.logger.error('PDF parsing resulted in empty text');
          throw error;
        }
      } catch (parseError: any) {
        const errorMessage =
          parseError instanceof Error
            ? parseError.message
            : 'Unknown parsing error';
        const error = new HttpException(
          `Failed to parse PDF: ${errorMessage}`,
          HttpStatus.BAD_REQUEST,
        );
        this.logger.error(`PDF parsing error: ${errorMessage}`);
        throw error;
      }

      const text: string = pdfData.text;
      this.logger.log(`Extracted ${text.length} characters from PDF`);

      // 2. Chunk text (simple split, can be improved)
      const chunks: string[] = text.match(/(.|\n){1,1000}/g) || [];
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
            const response: AxiosResponse<OllamaEmbeddingResponse> =
              await axios.post(`${this.ollamaUrl}/api/embeddings`, {
                model: embeddingModel,
                prompt: chunk,
              });

            if (!response.data || !Array.isArray(response.data.embedding)) {
              const error = new HttpException(
                `Invalid embedding response for chunk ${i + 1}`,
                HttpStatus.INTERNAL_SERVER_ERROR,
              );
              this.logger.error(
                `No embedding returned from Ollama for chunk ${i + 1}`,
              );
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
      } catch (error: any) {
        if (error instanceof HttpException) {
          throw error;
        }
        const errorMessage =
          error instanceof Error ? error.message : 'Unknown error';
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
        const points = embeddings.map((vector: number[], idx: number) => ({
          id: idx, // Use numeric index as point ID
          vector,
          payload: meta
            ? { documentId, chunk: chunks[idx], ...meta }
            : { documentId, chunk: chunks[idx] },
        }));

        // Derive collection name from provided meta.industry or file path (uploads/<industry>/...)
        const collectionName = this.deriveCollectionName(filePath, meta, orgId);
        console.log('Derived Collection Name: from admin embeding', collectionName);
        console.log('Using Collection Name:', orgId);

        const { collections } = await this.qdrant.getCollections();
        const isCollectionPresent = collections.some(
          (c) => c.name === collectionName,
        );

        if (!isCollectionPresent) {
          // Use the actual embedding dimension from the first embedding
          const vectorSize = embeddings[0]?.length || 768;
          this.logger.log(
            `Creating collection ${collectionName} with vector size ${vectorSize}`,
          );
          await this.qdrant.createCollection(collectionName, {
            vectors: {
              size: vectorSize,
              distance: 'Cosine',
            },
          });
        }

        await this.qdrant.upsert(collectionName, { points });
        this.logger.log(
          `Successfully stored ${points.length} embeddings for document ${documentId}`,
        );
      } catch (qdrantError: any) {
        const errorMessage =
          qdrantError instanceof Error
            ? qdrantError.message
            : 'Unknown vector DB error';
        const error = new HttpException(
          `Failed to store embeddings in vector database: ${errorMessage}`,
          HttpStatus.INTERNAL_SERVER_ERROR,
        );
        this.logger.error(`Qdrant storage error: ${errorMessage}`);
        throw error;
      }
    } catch (error: any) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(
        `Embedding process failed for document ${documentId}:`,
        errorMessage,
      );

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
   * @param orgId Organization ID
   * @param documentId Document ID to remove embeddings for
   */
  async removeDocumentEmbeddings(
    orgId: string,
    documentId: string,
  ): Promise<void> {
    try {
      const collectionName=orgId
      this.logger.log(
        `Starting removal of embeddings for document ${documentId} in org ${collectionName}`,
      );

      // Check if collection exists
      try {

        const { collections } = await this.qdrant.getCollections();
        console.log('Available collections:', collections);
        const isPresent = collections.some((c) => c.name === collectionName);
        if (!isPresent) {
          this.logger.warn(
            `Collection ${collectionName} does not exist; nothing to delete for document ${documentId}`,
          );
        }
      } catch (listErr) {
        this.logger.warn(
          `Failed to list Qdrant collections before delete; will attempt delete and handle errors:`,
          listErr,
        );
      }

      // Delete points with the specific documentId from the collection
      const deleteResult = await this.qdrant.delete(collectionName, {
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
    } catch (qdrantError: any) {
      const errorMessage =
        qdrantError instanceof Error
          ? qdrantError.message
          : 'Unknown vector DB error';
      const error = new HttpException(
        `Failed to remove embeddings from vector database: ${errorMessage}`,
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
      this.logger.error(
        `Qdrant removal error for document ${documentId}:`,
        errorMessage,
      );
      throw error;
    }
  }
}
