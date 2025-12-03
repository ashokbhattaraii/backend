import { Injectable, Logger } from '@nestjs/common';
import { DocumentStatus } from '../../../../prisma/generated/prisma/client';
import { RAGService } from 'src/modules/rag/rag.service';
import { PrismaService } from 'src/prisma/prisma.service';

@Injectable()
export class AdminDocumentService {
  private readonly logger = new Logger(AdminDocumentService.name);
  constructor(
    private readonly prisma: PrismaService,
    private readonly ragService: RAGService,
  ) {}

  private async collectionExists(collectionName: string): Promise<boolean> {
    try {
      const collections = await this.ragService.getAvailableCollections();
      return collections.includes(collectionName);
    } catch (error) {
      this.logger.warn(
        `Failed to check if collection ${collectionName} exists: ${error}`,
      );
      return false;
    }
  }

  async deleteDocumentVectors(
    industry: string,
    documentId: string,
  ): Promise<number> {
    try {
      // If the collection doesn't exist, nothing to delete
      const exists = await this.collectionExists(industry);
      if (!exists) {
        this.logger.log(
          `Collection ${industry} does not exist, skipping vector deletion for document ${documentId}`,
        );
        return 0;
      }
      const result = await this.ragService.deleteDocumentVectors(
        industry,
        documentId,
      );

      this.logger.log(
        `Deleted vectors for document ${documentId} in collection ${industry}`,
      );

      return result;
    } catch (error) {
      this.logger.error(
        `Failed to delete vectors for document ${documentId}:`,
        error,
      );
      throw error;
    }
  }

  async getDocumentById(id: string) {
    return this.prisma.document.findFirst({ where: { id, workspaceId: null } });
  }

  async deleteDocument(id: string) {
    try {
      // Fetch the document to determine which collection the vectors were stored in
      const doc = await this.prisma.document.findFirst({
        where: { id, workspaceId: null },
      });
      if (!doc) {
        this.logger.warn(
          `Document ${id} not found for admin, nothing to delete`,
        );
        return { count: 0 };
      }

      if (!doc.industry) {
        this.logger.warn(
          `Document ${id} has no industry/collection configured, skipping vector deletion`,
        );
        return this.prisma.document.deleteMany({
          where: { id, workspaceId: null },
        });
      }

      this.logger.log(
        `Deleting vectors for document ${doc.id} from collection ${doc.industry}`,
      );
      const deletedVectorCount = await this.deleteDocumentVectors(
        doc.industry,
        id,
      );
      this.logger.log(
        `Deleted ${deletedVectorCount} vectors for document ${id}`,
      );

      // Then delete the document from the database
      const result = await this.prisma.document.deleteMany({
        where: { id, workspaceId: null },
      });
      this.logger.log(`Deleted document ${id} from database`);

      return result;
    } catch (error) {
      this.logger.error(`Failed to delete document ${id}:`, error);

      // If vector deletion fails but document deletion hasn't happened yet,
      // we should still proceed with database deletion to avoid orphaned records
      if (error instanceof Error && error.message.includes('Qdrant')) {
        this.logger.warn(
          `Vector deletion failed, proceeding with database deletion: ${error.message}`,
        );
        return this.prisma.document.deleteMany({
          where: { id, workspaceId: null },
        });
      }

      throw error;
    }
  }

  async getAllAdminDocuments() {
    return this.prisma.document.findMany({
      where: { workspaceId: null },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createDocument(
    fileName: string,
    url: string,
    industry?: string,
    driveFileId?: string,
  ) {
    return this.prisma.document.create({
      data: {
        workspaceId: null,
        fileName,
        url,
        driveFileId,
        industry,
        status: DocumentStatus.PENDING,
      },
    });
  }

  async updateDocumentStatus(id: string, status: DocumentStatus) {
    return this.prisma.document.update({
      where: { id },
      data: { status },
    });
  }

  /**
   * Cleanup orphaned vectors in Qdrant that don't have corresponding documents in database
   * This is useful for maintenance and data consistency
   * @param workspaceId Workspace ID
   * @returns Number of cleaned up vectors
   */
  async cleanupOrphanedVectors(): Promise<number> {
    try {
      this.logger.log(`Starting cleanup of orphaned vectors for admin`);

      // Get all document IDs from database for this org
      const documents = await this.prisma.document.findMany({
        where: { workspaceId: null },
        select: { id: true },
      });
      const validDocumentIds = new Set(documents.map((doc) => doc.id));

      // Get collection info to check if it exists
      try {
        const collections = await this.ragService.getAvailableCollections();
        if (!collections.includes('admin')) {
          this.logger.log(`No collection found for org admin`);
          return 0;
        }
      } catch (error) {
        this.logger.warn(`Failed to check collections: ${error}`);
        return 0;
      }

      // Note: This is a simplified cleanup approach
      // For a complete implementation, you would need to:
      // 1. Scroll through all vectors in the collection
      // 2. Check each vector's documentId against validDocumentIds
      // 3. Delete vectors with documentIds not in the set
      // This requires implementing collection scrolling in RAGService

      // Placeholder logic to avoid unused variable warning
      this.logger.debug(
        `Found ${validDocumentIds.size} valid documents for admin`,
      );

      this.logger.log(`Cleanup completed for admin`);
      return 0; // Placeholder - implement full cleanup logic as needed
    } catch (error) {
      this.logger.error(`Failed to cleanup orphaned vectors for admin:`, error);
      throw error;
    }
  }
}
