import { Module } from '@nestjs/common';
import { AdminEmbeddingService } from './embedding.service';
import { AdminEmbeddingController } from './embedding.controller';
import { AdminDocumentModule } from '../document/document.module';
import { PrismaModule } from 'src/prisma/prisma.module';

@Module({
  imports: [AdminDocumentModule, PrismaModule],
  providers: [AdminEmbeddingService],
  controllers: [AdminEmbeddingController],
  exports: [AdminEmbeddingService],
})
export class AdminEmbeddingModule {}
