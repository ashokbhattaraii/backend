import { Module } from '@nestjs/common';
import { PrismaModule } from '@prisma/prisma.module';
import { WebDocumentController } from './web-document.controller';
import { WebDocumentService } from './web-document.service';
import { RAGModule } from '@modules/rag/rag.module';

@Module({
  imports: [PrismaModule, RAGModule],
  providers: [WebDocumentService],
  controllers: [WebDocumentController],
  exports: [WebDocumentService],
})
export class WebDocumentModule {}
