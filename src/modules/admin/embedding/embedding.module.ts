import { Module } from '@nestjs/common';
import { AdminEmbeddingService } from './embedding.service';
import { AdminEmbeddingController } from './embedding.controller';
import { AdminDocumentModule } from '@modules/admin/document/document.module';
import { PrismaModule } from '@prisma/prisma.module';

@Module({
  imports: [AdminDocumentModule, PrismaModule],
  providers: [AdminEmbeddingService],
  controllers: [AdminEmbeddingController],
  exports: [AdminEmbeddingService],
})
export class AdminEmbeddingModule {}
