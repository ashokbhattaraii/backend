import { Module } from '@nestjs/common';
import { RAGController } from './rag.controller';
import { RAGService } from './rag.service';
import { QueryHistoryModule } from '../query-history/query-history.module';
import { OrganizationApiKeyModule } from '../organization-api-key/organization-api-key.module';
import { PrismaModule } from '../../prisma/prisma.module';

@Module({
  imports: [QueryHistoryModule, OrganizationApiKeyModule, PrismaModule],
  controllers: [RAGController],
  providers: [RAGService],
  exports: [RAGService],
})
export class RAGModule {}
