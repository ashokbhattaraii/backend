import { RAGService } from '@modules/rag/rag.service';
import { HttpException, HttpStatus, Injectable, Logger } from '@nestjs/common';
import { Prisma, Webdocument, Workspace } from '@prisma-client';
import { PrismaService } from '@prisma/prisma.service';

@Injectable()
export class WebDocumentService {
  private readonly logger = new Logger(WebDocumentService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly ragService: RAGService,
  ) {}

  private async getWorkspaceOrThrow(workspaceId: string): Promise<Workspace> {
    const workSpace = await this.prisma.workspace.findUnique({
      where: { id: workspaceId },
    });
    if (!workSpace) {
      throw new HttpException('Workspace not found', HttpStatus.NOT_FOUND);
    }
    return workSpace;
  }

  async createWebDocument(url: string, content: string, workspaceId: string): Promise<Webdocument> {
    await this.getWorkspaceOrThrow(workspaceId);
    try {
      return this.prisma.webdocument.create({
        data: {
          url,
          content,
          workspaceId,
        },
      });
    } catch (error) {
      this.logger.error(`Error in ceating web document:${error}`);
      throw error;
    }
  }

  async getWebDocumentById(id: string): Promise<Webdocument | null> {
    return this.prisma.webdocument.findUnique({
      where: { id },
    });
  }

  async listWebDocuments(workspaceId: string): Promise<Webdocument[]> {
    await this.getWorkspaceOrThrow(workspaceId);
    return this.prisma.webdocument.findMany({
      where: { workspaceId },
    });
  }

  async updateWebDocument(
    id: string,
    workspaceId: string,
    data: Prisma.WebdocumentUpdateInput,
  ): Promise<Webdocument> {
    await this.getWorkspaceOrThrow(workspaceId);
    try {
      const webDoc = await this.prisma.webdocument.findUnique({
        where: { id },
      });
      if (!webDoc) {
        throw new HttpException('Web Document not found', HttpStatus.NOT_FOUND);
      }
      return this.prisma.webdocument.update({
        where: { id },
        data,
      });
    } catch (error) {
      this.logger.error(`Error in updating web document:${error}`);
      throw error;
    }
  }

  async deleteWebDocument(id: string, workspaceId: string) {
    await this.getWorkspaceOrThrow(workspaceId);
    try {
      const webDoc = await this.prisma.webdocument.findUnique({
        where: { id },
      });

      if (!webDoc) {
        throw new HttpException('Web Document not found', HttpStatus.NOT_FOUND);
      }
      const deletedVectorCount = await this.ragService.deleteDocumentVectors(workspaceId, id);
      this.logger.log(`Deleted ${deletedVectorCount} vectors for document ${id}`);

      return this.prisma.webdocument.deleteMany({
        where: { id, workspaceId },
      });
    } catch (error) {
      this.logger.error(`Failed to delete web document ${id}:`, error);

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
}
