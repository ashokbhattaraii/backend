import { Module } from '@nestjs/common';
import { AdminDocumentController } from './document.controller';
import { AdminDocumentService } from './document.service';
import { RAGModule } from '../rag/rag.module';
import { PrismaModule } from '../../prisma/prisma.module';

@Module({
  imports: [RAGModule, PrismaModule],
  controllers: [AdminDocumentController],
  providers: [AdminDocumentService],
  exports: [AdminDocumentService],
})
export class AdminDocumentModule {}
