import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsInt, Min, Max, IsString } from 'class-validator';
import { Transform } from 'class-transformer';

export class QueryHistoryDto {
  @ApiProperty({
    description: 'Query history ID',
    example: 'ckw1234567890',
  })
  id: string;

  @ApiProperty({
    description: 'Workspace ID',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  workspaceId: string;

  @ApiProperty({
    description: 'User ID who made the query',
    example: '550e8400-e29b-41d4-a716-446655440001',
    required: false,
  })
  userId?: string;

  @ApiProperty({
    description: 'User question',
    example: 'What is the company policy on remote work?',
  })
  question: string;

  @ApiProperty({
    description: 'AI-generated answer',
    example:
      'According to the employee handbook, remote work is allowed up to 3 days per week...',
  })
  answer: string;

  @ApiProperty({
    description: 'Confidence score of the answer (0-100)',
    example: 85,
    required: false,
  })
  confidence?: number;

  @ApiProperty({
    description: 'Source document IDs used for the answer',
    example: ['doc_123', 'doc_456'],
    type: [String],
    required: false,
  })
  sourceDocuments?: string[];

  @ApiProperty({
    description: 'Processing time in milliseconds',
    example: 1500,
    required: false,
  })
  processingTimeMs?: number;

  @ApiProperty({
    description: 'Total tokens used for the query',
    example: 450,
    required: false,
  })
  totalTokensUsed?: number;

  @ApiProperty({
    description: 'User rating (1-5)',
    example: 4,
    required: false,
  })
  userRating?: number;

  @ApiProperty({
    description: 'User feedback',
    example: 'The answer was helpful but could be more specific.',
    required: false,
  })
  userFeedback?: string;

  @ApiProperty({
    description: 'Query creation timestamp',
    example: '2024-01-15T10:30:00.000Z',
  })
  createdAt: Date;
}

export class QueryHistoryListDto {
  @ApiProperty({
    description: 'List of query history entries',
    type: [QueryHistoryDto],
  })
  queries: QueryHistoryDto[];

  @ApiProperty({
    description: 'Total number of queries',
    example: 150,
  })
  total: number;

  @ApiProperty({
    description: 'Current page number',
    example: 1,
  })
  page: number;

  @ApiProperty({
    description: 'Number of items per page',
    example: 50,
  })
  limit: number;
}

export class UpdateQueryFeedbackDto {
  @ApiProperty({
    description: 'User rating for the query response (1-5)',
    example: 4,
    minimum: 1,
    maximum: 5,
    required: false,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5)
  rating?: number;

  @ApiProperty({
    description: 'User feedback text',
    example:
      'The answer was helpful but could be more specific about the deadline.',
    required: false,
  })
  @IsOptional()
  @IsString()
  feedback?: string;
}

export class QueryStatisticsDto {
  @ApiProperty({
    description: 'Total number of queries',
    example: 1250,
  })
  totalQueries: number;

  @ApiProperty({
    description: 'Average confidence score',
    example: 78.5,
  })
  avgConfidence: number;

  @ApiProperty({
    description: 'Average processing time in milliseconds',
    example: 1850,
  })
  avgProcessingTime: number;

  @ApiProperty({
    description: 'Average tokens used per query',
    example: 420,
  })
  avgTokensUsed: number;

  @ApiProperty({
    description: 'Total cost for all queries',
    example: 12.45,
  })
  totalCost: number;
}

export class GetQueryHistoryDto {
  @ApiProperty({
    description: 'Number of queries to return',
    example: 50,
    default: 50,
    required: false,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  @Transform(({ value }) => parseInt(String(value), 10))
  limit?: number = 50;

  @ApiProperty({
    description: 'Number of queries to skip (for pagination)',
    example: 0,
    default: 0,
    required: false,
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Transform(({ value }) => parseInt(String(value), 10))
  offset?: number = 0;

  @ApiProperty({
    description: 'Filter by user ID',
    example: '550e8400-e29b-41d4-a716-446655440001',
    required: false,
  })
  @IsOptional()
  @IsString()
  userId?: string;
}
