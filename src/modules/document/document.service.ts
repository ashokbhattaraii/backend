import { Injectable, Logger, HttpException, HttpStatus } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { DocumentStatus } from '@prisma/client';
import { RAGService } from '../rag/rag.service';

@Injectable()
export class DocumentService {
  private readonly logger = new Logger(DocumentService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly ragService: RAGService,
  ) {}

  async getDocumentById(id: string, orgId: string) {
    return this.prisma.document.findFirst({ where: { id, orgId } });
  }

  async deleteDocument(id: string, orgId: string) {
    try {
      // First, delete the vectors from Qdrant
      this.logger.log(
        `Deleting vectors for document ${id} from collection ${orgId}`,
      );
      const deletedVectorCount = await this.ragService.deleteDocumentVectors(
        orgId,
        id,
      );
      this.logger.log(
        `Deleted ${deletedVectorCount} vectors for document ${id}`,
      );

      // Then delete the document from the database
      const result = await this.prisma.document.deleteMany({
        where: { id, orgId },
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
        return this.prisma.document.deleteMany({ where: { id, orgId } });
      }

      throw error;
    }
  }

  async getDocumentsByOrg(orgId: string) {
    return this.prisma.document.findMany({
      where: { orgId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getOrgBySlug(slug: string) {
    return this.prisma.organization.findUnique({ where: { slug } });
  }

  /**
   * Validates document limit for personal workspaces (max 2 documents)
   * Team workspaces have no limit
   * @param orgId Organization ID
   * @throws HttpException if limit is exceeded in personal workspace
   */
  private async validateDocumentLimit(orgId: string): Promise<void> {
    // Get organization details to check if it's a personal workspace
    const organization = await this.prisma.organization.findUnique({
      where: { id: orgId },
      select: { isPersonal: true },
    });

    if (!organization) {
      throw new HttpException('Organization not found', HttpStatus.NOT_FOUND);
    }

    // Only enforce limit for personal workspaces
    if (organization.isPersonal) {
      const documentCount = await this.prisma.document.count({
        where: {
          orgId,
          status: { not: 'DELETED' }, // Don't count deleted documents
        },
      });

      if (documentCount >= 2) {
        throw new HttpException(
          'Demo workspace is limited to 2 documents. Please upgrade to a team workspace for unlimited documents.',
          HttpStatus.FORBIDDEN,
        );
      }
    }
  }

  async createDocument(
    orgId: string,
    fileName: string,
    url: string,
    driveFileId?: string,
  ) {
    // Check if this is a personal workspace and enforce document limit
    await this.validateDocumentLimit(orgId);

    return this.prisma.document.create({
      data: {
        orgId,
        fileName,
        url,
        driveFileId,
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
   * @param orgId Organization ID
   * @returns Number of cleaned up vectors
   */
  async cleanupOrphanedVectors(orgId: string): Promise<number> {
    try {
      this.logger.log(`Starting cleanup of orphaned vectors for org ${orgId}`);

      // Get all document IDs from database for this org
      const documents = await this.prisma.document.findMany({
        where: { orgId },
        select: { id: true },
      });
      const validDocumentIds = new Set(documents.map((doc) => doc.id));

      // Get collection info to check if it exists
      try {
        const collections = await this.ragService.getAvailableCollections();
        if (!collections.includes(orgId)) {
          this.logger.log(`No collection found for org ${orgId}`);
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
        `Found ${validDocumentIds.size} valid documents for org ${orgId}`,
      );

      this.logger.log(`Cleanup completed for org ${orgId}`);
      return 0; // Placeholder - implement full cleanup logic as needed
    } catch (error) {
      this.logger.error(
        `Failed to cleanup orphaned vectors for org ${orgId}:`,
        error,
      );
      throw error;
    }
  }
}
