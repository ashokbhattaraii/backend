import { pipeline, env } from '@xenova/transformers';
import * as path from 'path';
import { Logger } from '@nestjs/common';

// Configure transformer environment
// eslint-disable-next-line @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-explicit-any
(env as any).cacheDir = path.join(process.cwd(), 'models');
// eslint-disable-next-line @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-explicit-any
(env as any).allowLocalModels = true;

const logger = new Logger('MCPDiscovery');

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let sentenceTransformer: any = null;

/**
 * Load the sentence transformer model
 */
async function loadModel() {
  if (!sentenceTransformer) {
    logger.log('Loading all-MiniLM-L6-v2 model...');

    sentenceTransformer = await pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2');
    logger.log('Model loaded successfully!');
  }
  // eslint-disable-next-line @typescript-eslint/no-unsafe-return
  return sentenceTransformer;
}

/**
 * Tool interface matching MCP tool structure
 */
export interface MCPTool {
  name: string;
  description: string;
  inputSchema?: {
    type: string;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    properties: Record<string, any>;
    required?: string[];
  };
}

/**
 * Tool with embedding for semantic search
 */
interface ToolWithEmbedding extends MCPTool {
  embedding: number[];
  searchText: string;
}

let toolsWithEmbeddings: ToolWithEmbedding[] = [];

/**
 * Convert tool definition into searchable text
 */
function toolToText(tool: MCPTool): string {
  const text = `${tool.name}: ${tool.description}`;
  //   if (tool.inputSchema?.properties) {
  //     const params = Object.entries(tool.inputSchema.properties)
  //       // eslint-disable-next-line @typescript-eslint/no-explicit-any
  //       .map(([key, value]: [string, any]) => {
  //         // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-assignment
  //         const desc = (value as any).description || '';
  //         return `${key} (${desc})`;
  //       })
  //       .join(', ');
  //     text += `. Parameters: ${params}`;
  //   }
  return text;
}

/**
 * Create embeddings for all tools
 */
export async function createToolEmbeddings(tools: MCPTool[]): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
  const model = await loadModel();
  logger.debug(`Creating embeddings for ${tools.length} tools...`);
  toolsWithEmbeddings = [];

  for (const tool of tools) {
    const searchText = toolToText(tool);
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const output = await model(searchText, {
      pooling: 'mean',
      normalize: true,
    });

    toolsWithEmbeddings.push({
      ...tool,
      // eslint-disable-next-line @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-explicit-any
      embedding: Array.from((output as any).data),
      searchText,
    });
  }

  logger.log(`Created embeddings for ${toolsWithEmbeddings.length} tools`);
}

/**
 * Calculate cosine similarity between two vectors
 */
function cosineSimilarity(a: number[], b: number[]): number {
  let dotProduct = 0;
  for (let i = 0; i < a.length; i++) {
    dotProduct += a[i] * b[i];
  }
  return dotProduct;
}

/**
 * Search tools using semantic similarity
 * @param query Natural language description of the task
 * @param topK Number of top tools to return
 * @param minScore Minimum similarity score threshold (0-1)
 * @returns Array of matching tools with similarity scores
 */
export async function searchTools(
  query: string,
  topK: number = 5,
  minScore: number = 0.1,
): Promise<
  Array<{
    name: string;
    description: string;
    score: number;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    inputSchema?: any;
  }>
> {
  if (toolsWithEmbeddings.length === 0) {
    logger.warn('No tool embeddings available. Call createToolEmbeddings first.');
    return [];
  }

  // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
  const model = await loadModel();

  // Embed the query
  // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
  const queryOutput = await model(query, {
    pooling: 'mean',
    normalize: true,
  });
  // eslint-disable-next-line @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-explicit-any
  const queryEmbedding: number[] = Array.from((queryOutput as any).data);

  // Calculate similarity with each tool
  const results = toolsWithEmbeddings.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
    score: cosineSimilarity(queryEmbedding, tool.embedding),
  }));
  console.log({
    results: results.map((r) => {
      return r.name + '-' + r.score;
    }),
  });
  const filteredResults = results.filter((r) => r.score >= minScore);
  const sortedResults = filteredResults.sort((a, b) => b.score - a.score).slice(0, topK);
  console.log({ sortedResults: sortedResults.map((r) => r.name) });

  logger.debug(
    `Query: "${query}" - Found ${sortedResults.length} tools above threshold ${minScore}`,
  );
  sortedResults.forEach((result) => {
    logger.debug(`  - ${result.name} (score: ${result.score.toFixed(4)})`);
  });

  return sortedResults;
}

/**
 * Clear cached embeddings (useful when tools change)
 */
export function clearToolEmbeddings(): void {
  toolsWithEmbeddings = [];
  logger.debug('Cleared tool embeddings cache');
}

/**
 * Get current number of cached tool embeddings
 */
export function getToolEmbeddingsCount(): number {
  return toolsWithEmbeddings.length;
}
