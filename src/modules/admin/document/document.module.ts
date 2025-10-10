import { Module } from '@nestjs/common';
import { AdminDocumentController } from './document.controller';
import { RAGModule } from '../../rag/rag.module';
import { PrismaModule } from '../../../prisma/prisma.module';
import { AdminDocumentService } from './document.service';

@Module({
  imports: [RAGModule, PrismaModule],
  controllers: [AdminDocumentController],
  providers: [AdminDocumentService],
  exports: [AdminDocumentService],
})
export class AdminDocumentModule {}
