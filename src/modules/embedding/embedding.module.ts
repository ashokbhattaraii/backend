import { Module } from '@nestjs/common';
import { EmbeddingService } from './embedding.service';
import { EmbeddingController } from './embedding.controller';
import { DocumentModule } from '../document/document.module';
import { PrismaModule } from '../../prisma/prisma.module';
import { AdminDocumentModule } from '../admin/document/document.module';

@Module({
  imports: [DocumentModule, AdminDocumentModule, PrismaModule],
  providers: [EmbeddingService],
  controllers: [EmbeddingController],
  exports: [EmbeddingService],
})
export class EmbeddingModule {}
