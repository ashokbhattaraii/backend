import { Module } from '@nestjs/common';
import { QueryHistoryService } from './query-history.service';

@Module({
  providers: [QueryHistoryService],
  exports: [QueryHistoryService],
})
export class QueryHistoryModule {}
