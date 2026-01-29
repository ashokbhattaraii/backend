import { Injectable, Logger, HttpException, HttpStatus } from '@nestjs/common';
import { PrismaService } from '@prisma/prisma.service';
import { DocumentStatus } from '@prisma-client';
import { RAGService } from '@modules/rag/rag.service';

interface QueryIndustry {
  workspaceId?: null;
  industry?: { in: string[] };
}
@Injectable()
export class DocumentService {
  private readonly logger = new Logger(DocumentService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly ragService: RAGService,
  ) {}

  async getWorkspaceWithOrgId(workspaceId: string) {
    return this.prisma.workspace.findUnique({
      where: { id: workspaceId },
      select: { id: true, orgId: true },
    });
  }

  async getDocumentById(id: string, workspaceId: string) {
    return this.prisma.document.findFirst({ where: { id, workspaceId } });
  }

  async deleteDocument(id: string, workspaceId: string) {
    try {
      // First, delete the vectors from Qdrant
      this.logger.log(`Deleting vectors for document ${id} from collection ${workspaceId}`);
      const deletedVectorCount = await this.ragService.deleteDocumentVectors(workspaceId, id);
      this.logger.log(`Deleted ${deletedVectorCount} vectors for document ${id}`);

      // Then delete the document from the database
      const result = await this.prisma.document.deleteMany({
        where: { id, workspaceId },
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
        return this.prisma.document.deleteMany({ where: { id, workspaceId } });
      }

      throw error;
    }
  }

  async getDocumentsByOrg(workspaceId: string) {
    return this.prisma.document.findMany({
      where: { workspaceId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getOrgBySlug(slug: string) {
    return this.prisma.workspace.findUnique({ where: { slug } });
  }

  /**
   * Validate document upload (placeholder for future limits)
   * According to PRD: All workspaces belong to organizations
   * @param workspaceId Workspace ID
   * @throws HttpException if workspace is invalid
   */
  private async validateDocumentLimit(workspaceId: string): Promise<void> {
    // Verify workspace exists and belongs to an organization
    const workspace = await this.prisma.workspace.findUnique({
      where: { id: workspaceId },
      select: { orgId: true },
    });

    if (!workspace) {
      throw new HttpException('Workspace not found', HttpStatus.NOT_FOUND);
    }

    if (!workspace.orgId) {
      throw new HttpException('Invalid workspace configuration', HttpStatus.BAD_REQUEST);
    }

    // Future: Add organization-based limits here if needed
  }

  async createDocument(workspaceId: string, fileName: string, url: string, driveFileId?: string) {
    // Check if this is a personal workspace and enforce document limit
    await this.validateDocumentLimit(workspaceId);
    const workspace = await this.prisma.workspace.findUnique({ where: { id: workspaceId } });
    if (!workspace) {
      throw new HttpException('Workspace not found', HttpStatus.NOT_FOUND);
    }

    return this.prisma.document.create({
      data: {
        workspaceId,
        fileName,
        url,
        driveFileId,
        industry: workspace?.sector,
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
  async cleanupOrphanedVectors(workspaceId: string): Promise<number> {
    try {
      this.logger.log(`Starting cleanup of orphaned vectors for org ${workspaceId}`);

      // Get all document IDs from database for this org
      const documents = await this.prisma.document.findMany({
        where: { workspaceId },
        select: { id: true },
      });
      const validDocumentIds = new Set(documents.map((doc) => doc.id));

      // Get collection info to check if it exists
      try {
        const collections = await this.ragService.getAvailableCollections();
        if (!collections.includes(workspaceId)) {
          this.logger.log(`No collection found for org ${workspaceId}`);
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
      this.logger.debug(`Found ${validDocumentIds.size} valid documents for org ${workspaceId}`);

      this.logger.log(`Cleanup completed for org ${workspaceId}`);
      return 0; // Placeholder - implement full cleanup logic as needed
    } catch (error) {
      this.logger.error(`Failed to cleanup orphaned vectors for org ${workspaceId}:`, error);
      throw error;
    }
  }

  async getDocumentsByIndustry(industry?: string, workspaceId?: string) {
    const where: QueryIndustry = {
      workspaceId: null,
    };

    if (industry) {
      const industries = industry.split(',').map((i) => i.trim());
      where.industry = { in: industries };
    }

    const docs = await this.prisma.document.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        KBToDocumentStatus: {
          where: { workspaceId }, // check if this doc is disabled for this workspace
          select: { id: true }, // presence → disabled
        },
      },
    });

    return docs.map((doc) => ({
      ...doc,
      enabled: doc.KBToDocumentStatus.length === 0, // no row → enabled, row exists → disabled
    }));
  }

  async toggleDocumentStatus(workspaceId: string, documentId: string) {
    if (!workspaceId || !documentId) {
      throw new HttpException('workspaceId and documentId are required.', HttpStatus.BAD_REQUEST);
    }

    // Step 1: Check if this workspace already has this doc disabled
    const existing = await this.prisma.kBToDocument.findUnique({
      where: { workspaceId_documentId: { workspaceId, documentId } },
    });

    if (existing) {
      // Step 2: If found, it means doc is currently DISABLED → remove it (enable it)
      await this.prisma.kBToDocument.delete({
        where: { workspaceId_documentId: { workspaceId, documentId } },
      });

      return {
        workspaceId,
        documentId,
        enabled: true,
        message: 'Document has been ENABLED for this workspace.',
      };
    } else {
      // Step 3: If not found, create it (disable the document)
      await this.prisma.kBToDocument.create({
        data: { workspaceId, documentId, enabled: false },
      });

      return {
        workspaceId,
        documentId,
        enabled: false,
        message: 'Document has been DISABLED for this workspace.',
      };
    }
  }
}
