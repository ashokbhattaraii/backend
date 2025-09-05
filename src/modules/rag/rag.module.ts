import { Module } from '@nestjs/common';
import { RAGController } from './rag.controller';
import { RAGService } from './rag.service';
import { QueryHistoryModule } from '../query-history/query-history.module';

@Module({
  imports: [QueryHistoryModule],
  controllers: [RAGController],
  providers: [RAGService],
  exports: [RAGService],
})
export class RAGModule {}
