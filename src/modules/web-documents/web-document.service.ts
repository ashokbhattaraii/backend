import { RAGService } from '@modules/rag/rag.service';
import { HttpException, HttpStatus, Injectable, Logger } from '@nestjs/common';
import { Prisma, Webdocument, Workspace } from '@prisma-client';
import { PrismaService } from '@prisma/prisma.service';
import { UUID } from 'node:crypto';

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
    try {
      await this.getWorkspaceOrThrow(workspaceId);

      return await this.prisma.webdocument.create({
        data: {
          url,
          content,
          workspaceId,
        },
      });
    } catch (error) {
      this.logger.error(`Error in creating web document:${error}`);

      throw new HttpException(
        `Failed to create web document: ${error instanceof Error ? error.message : 'Unknown error'}`,
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async getWebDocumentById(id: UUID, workspaceId: UUID): Promise<Webdocument | null> {
    try {
      return await this.prisma.webdocument.findFirst({
        where: { id, workspaceId },
      });
    } catch (error) {
      this.logger.error(`Error in getting web document by id:${error}`);
      throw new HttpException(
        `Failed to get web document by id: ${error instanceof Error ? error.message : 'Unknown error'}`,
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async listWebDocuments(workspaceId: string): Promise<Webdocument[]> {
    try {
      await this.getWorkspaceOrThrow(workspaceId);
      return await this.prisma.webdocument.findMany({
        where: { workspaceId },
      });
    } catch (error) {
      this.logger.error(`Error in listing web documents:${error}`);
      throw new HttpException(
        `Failed to list web documents: ${error instanceof Error ? error.message : 'Unknown error'}`,
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async updateWebDocument(
    id: UUID,
    workspaceId: UUID,
    data: Prisma.WebdocumentUpdateInput,
  ): Promise<Webdocument> {
    try {
      await this.getWorkspaceOrThrow(workspaceId);

      const webDoc = await this.prisma.webdocument.findUnique({
        where: { id },
      });
      if (!webDoc) {
        throw new HttpException('Web Document not found', HttpStatus.NOT_FOUND);
      }
      return await this.prisma.webdocument.update({
        where: { id },
        data,
      });
    } catch (error) {
      this.logger.error(`Error in updating web document:${error}`);
      throw new HttpException(
        `Failed to update web document: ${error instanceof Error ? error.message : 'Unknown error'}`,
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async deleteWebDocument(id: UUID, workspaceId: UUID) {
    try {
      await this.getWorkspaceOrThrow(workspaceId);

      const webDoc = await this.prisma.webdocument.findUnique({
        where: { id },
      });

      if (!webDoc) {
        throw new HttpException('Web Document not found', HttpStatus.NOT_FOUND);
      }
      const deletedVectorCount = await this.ragService.deleteDocumentVectors(workspaceId, id);
      this.logger.log(`Deleted ${deletedVectorCount} vectors for document ${id}`);

      await this.prisma.webdocument.deleteMany({
        where: { id, workspaceId },
      });

      return { message: 'Web document deleted.' };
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
