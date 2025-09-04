import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { DocumentStatus } from '@prisma/client';

@Injectable()
export class DocumentService {
  constructor(private readonly prisma: PrismaService) {}

  async getDocumentById(id: string, orgId: string) {
    return this.prisma.document.findFirst({ where: { id, orgId } });
  }

  async deleteDocument(id: string, orgId: string) {
    return this.prisma.document.deleteMany({ where: { id, orgId } });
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

  async createDocument(
    orgId: string,
    fileName: string,
    url: string,
    driveFileId?: string,
  ) {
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
}
