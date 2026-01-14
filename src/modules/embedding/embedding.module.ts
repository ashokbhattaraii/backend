import { Module } from '@nestjs/common';
import { EmbeddingService } from './embedding.service';
import { EmbeddingController } from './embedding.controller';
import { DocumentModule } from '@modules/document/document.module';
import { PrismaModule } from '@prisma/prisma.module';
import { WebDocumentModule } from '@modules/web-documents/web-document.module';
@Module({
  imports: [DocumentModule, PrismaModule, WebDocumentModule],
  providers: [EmbeddingService, WebDocumentModule],
  controllers: [EmbeddingController],
  exports: [EmbeddingService],
})
export class EmbeddingModule {}
