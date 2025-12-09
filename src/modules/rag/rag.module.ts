import { Module } from '@nestjs/common';
import { RAGController } from '@modules/rag/rag.controller';
import { RAGService } from '@modules/rag/rag.service';
import { QueryHistoryModule } from '@modules/query-history/query-history.module';
import { OrganizationApiKeyModule } from '@modules/organization-api-key/organization-api-key.module';
import { PrismaModule } from '@prisma/prisma.module';

@Module({
  imports: [QueryHistoryModule, OrganizationApiKeyModule, PrismaModule],
  controllers: [RAGController],
  providers: [RAGService],
  exports: [RAGService],
})
export class RAGModule {}
