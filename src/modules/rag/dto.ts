import {
  IsString,
  IsOptional,
  IsNumber,
  IsBoolean,
  Min,
  Max,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';

export class SemanticSearchDto {
  @ApiProperty({
    description: 'Search query to find relevant documents',
    example: 'What is the company vacation policy?',
    minLength: 1,
    maxLength: 1000,
  })
  @IsString()
  query: string;

  @ApiPropertyOptional({
    description: 'Maximum number of results to return',
    example: 5,
    minimum: 1,
    maximum: 20,
    default: 5,
  })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(20)
  @Transform(({ value }) =>
    typeof value === 'string' ? parseInt(value, 10) : (value as number),
  )
  limit?: number = 5;

  @ApiPropertyOptional({
    description: 'Minimum similarity score threshold (0-1)',
    example: 0.7,
    minimum: 0,
    maximum: 1,
    default: 0.7,
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  @Transform(({ value }) =>
    typeof value === 'string' ? parseFloat(value) : value,
  )
  scoreThreshold?: number = 0.7;
}

export class RAGQueryDto {
  @ApiProperty({
    description: 'Question to ask the AI assistant',
    example:
      'What are the work from home policies and how many days can I work remotely?',
    minLength: 1,
    maxLength: 2000,
  })
  @IsString()
  query: string;

  @ApiPropertyOptional({
    description: 'Maximum number of source documents to use',
    example: 5,
    minimum: 1,
    maximum: 10,
    default: 5,
  })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(10)
  @Transform(({ value }) =>
    typeof value === 'string' ? parseInt(value, 10) : value,
  )
  maxSources?: number = 5;

  @ApiPropertyOptional({
    description: 'Minimum similarity score for source selection (0-1)',
    example: 0.7,
    minimum: 0,
    maximum: 1,
    default: 0.7,
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  @Transform(({ value }) =>
    typeof value === 'string' ? parseFloat(value) : value,
  )
  scoreThreshold?: number = 0.7;

  @ApiPropertyOptional({
    description: 'Include full metadata in response sources',
    example: true,
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  @Transform(({ value }) => {
    if (typeof value === 'string') {
      return value.toLowerCase() === 'true';
    }
    return Boolean(value);
  })
  includeMetadata?: boolean = true;

  @ApiPropertyOptional({
    description:
      'Response creativity level (0-1). Lower = more focused, Higher = more creative',
    example: 0.7,
    minimum: 0,
    maximum: 1,
    default: 0.7,
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  @Transform(({ value }) =>
    typeof value === 'string' ? parseFloat(value) : value,
  )
  temperature?: number = 0.7;
}

export class DeleteDocumentVectorsDto {
  @ApiProperty({
    description: 'Document ID to delete vectors for',
    example: 'doc_123',
  })
  @IsString()
  documentId: string;
}

// Response DTOs for documentation
export class SearchResultDto {
  @ApiProperty({
    description: 'Unique identifier of the result',
    example: 'vec_123',
  })
  id: string | number;

  @ApiProperty({
    description: 'Similarity score (0-1)',
    example: 0.95,
  })
  score: number;

  @ApiProperty({
    description: 'Document metadata and content',
    example: {
      documentId: 'doc_123',
      chunk:
        'Company policy states that employees can work from home up to 3 days per week...',
      summary: 'Work from home policy details',
    },
  })
  payload: {
    documentId: string;
    chunk: string;
    [key: string]: any;
  };
}

export class RAGResponseDto {
  @ApiProperty({
    description: 'AI-generated answer based on retrieved documents',
    example:
      'Based on the company handbook, employees can work from home up to 3 days per week. You need to coordinate with your manager and ensure at least 2 days of office presence for team collaboration.',
  })
  answer: string;

  @ApiProperty({
    description: 'Source documents used to generate the answer',
    type: [SearchResultDto],
  })
  sources: SearchResultDto[];

  @ApiProperty({
    description: 'Confidence level of the answer (0-100)',
    example: 85,
  })
  confidence: number;

  @ApiProperty({
    description: 'Processing time in milliseconds',
    example: 1247,
  })
  processingTime: number;
}

export class SemanticSearchResponseDto {
  @ApiProperty({
    description: 'Array of relevant document chunks',
    type: [SearchResultDto],
  })
  results: SearchResultDto[];

  @ApiProperty({
    description: 'Total processing time in milliseconds',
    example: 234,
  })
  processingTime: number;

  @ApiProperty({
    description: 'Query that was searched',
    example: 'vacation policy',
  })
  query: string;
}

export class CollectionInfoDto {
  @ApiProperty({
    description: 'Collection name (organization ID)',
    example: 'org_123',
  })
  name: string;

  @ApiProperty({
    description: 'Number of vectors in the collection',
    example: 1542,
  })
  vectorsCount: number;

  @ApiProperty({
    description: 'Collection status',
    example: 'green',
  })
  status: string;
}

export class HealthCheckDto {
  @ApiProperty({
    description: 'Qdrant vector database status',
    example: true,
  })
  qdrant: boolean;

  @ApiProperty({
    description: 'Ollama service status',
    example: true,
  })
  ollama: boolean;

  @ApiProperty({
    description: 'Embedding model availability',
    example: true,
  })
  embeddingModel: boolean;

  @ApiProperty({
    description: 'Chat model availability',
    example: true,
  })
  chatModel: boolean;
}
