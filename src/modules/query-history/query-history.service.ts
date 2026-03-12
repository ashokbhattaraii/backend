import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '@prisma/prisma.service';
import { Prisma, QueryHistory } from '@prisma-client';

export interface CreateQueryHistoryDto {
  workspaceId?: string | null;
  orgId?: string | null;
  userId?: string | null;
  question: string;
  answer: string;
  confidence?: number;
  sourceDocuments?: string[];
  contextTokens?: number;
  processingTimeMs?: number;
  totalTokensUsed?: number;
  cost?: number;
  ipAddress?: string;
  userAgent?: string;
  apiKeyId?: string;
}

export interface FormattedSource {
  id: number;
  score: number;
  payload: {
    documentId: string;
    chunk: string;
    fileName: string;
  };
}

export interface FormattedQueryHistoryItem {
  id: string;
  question: string;
  answer: string;
  confidence: number | null;
  processingTime: number | null;
  sources: FormattedSource[];
  createdAt: Date;
}

@Injectable()
export class QueryHistoryService {
  private readonly logger = new Logger(QueryHistoryService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Create a new query history entry
   * @param data Query history data
   * @returns Created query history record
   */
  async createQueryHistory(data: CreateQueryHistoryDto): Promise<QueryHistory> {
    try {
      // Populate orgId: prefer explicit, otherwise derive from workspace
      let orgId: string | null = null;

      if (data.workspaceId) {
        const ws = await this.prisma.workspace.findUnique({
          where: { id: data.workspaceId },
          select: { orgId: true },
        });
        orgId = ws?.orgId ?? null;
        this.logger.log(
          `Derived orgId ${orgId} from workspaceId ${data.workspaceId} for query history entry`,
        );
      }

      const queryHistory = await this.prisma.queryHistory.create({
        data: {
          workspaceId: data.workspaceId ?? null,
          orgId: orgId,
          userId: data.userId ?? null,
          question: data.question,
          answer: data.answer,
          confidence: data.confidence,
          sourceDocuments: data.sourceDocuments || [],
          contextTokens: data.contextTokens,
          processingTimeMs: data.processingTimeMs,
          totalTokensUsed: data.totalTokensUsed,
          cost: data.cost,
          ipAddress: data.ipAddress,
          userAgent: data.userAgent,
          apiKeyId: data.apiKeyId,
        },
      });

      this.logger.log(`Created query history entry ${queryHistory.id}`);
      return queryHistory;
    } catch (error) {
      this.logger.error('Failed to create query history:', error);
      throw error;
    }
  }

  /**
   * Get query history for an organization
   * @param workspaceId Workspace ID
   * @param limit Number of records to return
   * @param offset Offset for pagination
   * @returns Query history records
   */
  async getQueryHistory(
    workspaceId: string,
    limit: number = 50,
    offset: number = 0,
  ): Promise<QueryHistory[]> {
    try {
      return await this.prisma.queryHistory.findMany({
        where: { workspaceId },
        orderBy: { createdAt: 'desc' },
        take: limit,
        skip: offset,
      });
    } catch (error) {
      this.logger.error(`Failed to get query history for org ${workspaceId}:`, error);
      throw error;
    }
  }

  /**
   * Get query history by user
   * @param workspaceId Workspace ID
   * @param userId User ID
   * @param limit Number of records to return
   * @param offset Offset for pagination
   * @returns Query history records
   */
  async getQueryHistoryByUser(
    workspaceId: string,
    userId: string,
    limit: number = 500,
    offset: number = 0,
  ): Promise<QueryHistory[]> {
    try {
      const records = await this.prisma.queryHistory.findMany({
        where: {
          workspaceId,
          userId,
        },
        orderBy: { createdAt: 'desc' },
        take: limit,
        skip: offset,
      });

      return records;
    } catch (error) {
      this.logger.error('Failed to get formatted history:', error);
      throw error;
    }
  }

  /**
   * Get formatted query history for a user including document file names in sources
   */
  async getFormattedQueryHistoryByUser(
    workspaceId: string,
    userId: string,
    limit: number = 50,
    offset: number = 0,
  ): Promise<FormattedQueryHistoryItem[]> {
    try {
      const records = await this.prisma.queryHistory.findMany({
        where: { workspaceId, userId },
        orderBy: { createdAt: 'desc' },
        take: limit,
        skip: offset,
      });

      const allDocIds = Array.from(new Set(records.flatMap((r) => r.sourceDocuments || [])));

      const docs = allDocIds.length
        ? await this.prisma.document.findMany({
            where: { id: { in: allDocIds } },
            select: { id: true, fileName: true },
          })
        : [];

      const docMap: Record<string, string> = {};
      docs.forEach((d) => {
        docMap[d.id] = d.fileName;
      });

      return records.map((record) => ({
        id: record.id,
        question: record.question,
        answer: record.answer || '',
        confidence: record.confidence ?? null,
        processingTime: record.processingTimeMs ?? null,
        sources: (record.sourceDocuments || []).map((docId, index) => ({
          id: index + 1,
          score: 0,
          payload: {
            documentId: docId,
            chunk: '',
            fileName: docMap[docId] ?? docId,
          },
        })),
        createdAt: record.createdAt,
      }));
    } catch (error) {
      this.logger.error('Failed to get formatted history:', error);
      throw error;
    }
  }
  /**
   * Update user feedback for a query
   * @param queryId Query history ID
   * @param rating User rating (1-5)
   * @param feedback User feedback text
   * @returns Updated query history record
   */
  async updateQueryFeedback(
    queryId: string,
    rating?: number,
    feedback?: string,
  ): Promise<QueryHistory> {
    try {
      const updated = await this.prisma.queryHistory.update({
        where: { id: queryId },
        data: {
          userRating: rating,
          userFeedback: feedback,
        },
      });

      this.logger.log(`Updated feedback for query ${queryId}`);
      return updated;
    } catch (error) {
      this.logger.error(`Failed to update feedback for query ${queryId}:`, error);
      throw error;
    }
  }

  /**
   * Get query statistics for an organization
   * @param workspaceId Workspace ID
   * @param startDate Start date for statistics
   * @param endDate End date for statistics
   * @returns Query statistics
   */
  async getQueryStatistics(
    workspaceId: string,
    startDate?: Date,
    endDate?: Date,
  ): Promise<{
    totalQueries: number;
    avgConfidence: number;
    avgProcessingTime: number;
    avgTokensUsed: number;
    totalCost: number;
  }> {
    try {
      const whereClause: {
        workspaceId: string;
        createdAt?: {
          gte?: Date;
          lte?: Date;
        };
      } = { workspaceId };

      if (startDate || endDate) {
        whereClause.createdAt = {};
        if (startDate) whereClause.createdAt.gte = startDate;
        if (endDate) whereClause.createdAt.lte = endDate;
      }

      const stats = await this.prisma.queryHistory.aggregate({
        where: whereClause,
        _count: { id: true },
        _avg: {
          confidence: true,
          processingTimeMs: true,
          totalTokensUsed: true,
          cost: true,
        },
        _sum: {
          cost: true,
        },
      });

      return {
        totalQueries: stats._count.id,
        avgConfidence: stats._avg.confidence || 0,
        avgProcessingTime: stats._avg.processingTimeMs || 0,
        avgTokensUsed: stats._avg.totalTokensUsed || 0,
        totalCost: Number(stats._sum.cost) || 0,
      };
    } catch (error) {
      this.logger.error(`Failed to get query statistics for org ${workspaceId}:`, error);
      throw error;
    }
  }

  /**
   * Get query statistics aggregated by organization
   * @param orgId Organization ID
   * @param startDate Start date for statistics
   * @param endDate End date for statistics
   */
  async getQueryStatisticsByOrg(
    orgId: string,
    startDate?: Date,
    endDate?: Date,
  ): Promise<{
    totalQueries: number;
    avgConfidence: number;
    avgProcessingTime: number;
    avgTokensUsed: number;
    totalCost: number;
  }> {
    try {
      const whereClause: {
        orgId: string;
        createdAt?: {
          gte?: Date;
          lte?: Date;
        };
      } = { orgId };

      if (startDate || endDate) {
        whereClause.createdAt = {};
        if (startDate) whereClause.createdAt.gte = startDate;
        if (endDate) whereClause.createdAt.lte = endDate;
      }

      const stats = await this.prisma.queryHistory.aggregate({
        where: whereClause,
        _count: { id: true },
        _avg: {
          confidence: true,
          processingTimeMs: true,
          totalTokensUsed: true,
          cost: true,
        },
        _sum: {
          cost: true,
        },
      });

      return {
        totalQueries: stats._count.id,
        avgConfidence: stats._avg.confidence || 0,
        avgProcessingTime: stats._avg.processingTimeMs || 0,
        avgTokensUsed: stats._avg.totalTokensUsed || 0,
        totalCost: Number(stats._sum.cost) || 0,
      };
    } catch (error) {
      this.logger.error(`Failed to get query statistics for org ${orgId}:`, error);
      throw error;
    }
  }
}
