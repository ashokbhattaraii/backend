import { Injectable, Logger } from '@nestjs/common';
import { QdrantClient } from '@qdrant/js-client-rest';
import axios, { AxiosResponse } from 'axios';
import * as fs from 'fs';
import * as pdfParse from 'pdf-parse';

interface OllamaEmbeddingResponse {
  embedding: number[];
}

@Injectable()
export class EmbeddingService {
  private readonly logger = new Logger(EmbeddingService.name);
  private readonly qdrant = new QdrantClient({
    url: process.env.QDRANT_URL || 'http://localhost:6333',
    apiKey: process.env.QDRANT_API_KEY,
  });
  private readonly ollamaUrl =
    process.env.OLLAMA_URL || 'http://localhost:11434';
  private readonly embeddingModel =
    process.env.EMBEDDING_MODEL || 'nomic-embed-text:latest';

  async embedPdfAndStore(
    orgId: string,
    filePath: string,
    documentId: string,
    meta?: Record<string, any>,
  ): Promise<void> {
    try {
      // 1. Read and parse PDF
      const dataBuffer = fs.readFileSync(filePath);
      const pdfParseFn = pdfParse as unknown as (
        input: Buffer,
      ) => Promise<{ text: string }>;
      const pdfData = await pdfParseFn(dataBuffer);
      if (!pdfData || typeof pdfData.text !== 'string') {
        throw new Error('Failed to extract text from PDF.');
      }
      const text: string = pdfData.text;

      // 2. Chunk text (simple split, can be improved)
      const chunks: string[] = text.match(/(.|\n){1,1000}/g) || [];
      if (!chunks.length) throw new Error('No text chunks found in PDF.');

      // 3. Get embeddings for each chunk
      const embeddings: number[][] = await Promise.all(
        chunks.map(async (chunk) => {
          const response: AxiosResponse<OllamaEmbeddingResponse> =
            await axios.post(`${this.ollamaUrl}/api/embeddings`, {
              model: this.embeddingModel,
              prompt: chunk,
            });
          if (!response.data || !Array.isArray(response.data.embedding)) {
            throw new Error('No embedding returned from Ollama.');
          }
          return response.data.embedding;
        }),
      );

      // 4. Store in Qdrant
      const points = embeddings.map((vector: number[], idx: number) => ({
        id: idx, // Use numeric index as point ID
        vector,
        payload: meta
          ? { documentId, chunk: chunks[idx], ...meta }
          : { documentId, chunk: chunks[idx] },
      }));

      // Check if collection exists, create if not
      const { collections } = await this.qdrant.getCollections();
      const isTenantCollectionPresent: boolean = collections.some(
        (tenant) => tenant.name === orgId,
      );
      if (!isTenantCollectionPresent) {
        // Use the actual embedding dimension from the first embedding
        const vectorSize = embeddings[0]?.length || 768;
        this.logger.log(
          `Creating collection ${orgId} with vector size ${vectorSize}`,
        );
        await this.qdrant.createCollection(orgId, {
          vectors: {
            size: vectorSize,
            distance: 'Cosine',
          },
        });
      }
      await this.qdrant.upsert(orgId, { points });
      this.logger.log(
        `Stored ${points.length} embeddings for document ${documentId}`,
      );
    } catch (error) {
      this.logger.error('Failed to embed and store PDF:', error);
      throw error;
    }
  }
}
