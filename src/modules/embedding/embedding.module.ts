import { Module } from '@nestjs/common';
import { EmbeddingService } from './embedding.service';
import { EmbeddingController } from './embedding.controller';
import { DocumentModule } from '../document/document.module';
import { PrismaModule } from '../../prisma/prisma.module';

@Module({
  imports: [DocumentModule, PrismaModule],
  providers: [EmbeddingService],
  controllers: [EmbeddingController],
  exports: [EmbeddingService],
})
export class EmbeddingModule {}
