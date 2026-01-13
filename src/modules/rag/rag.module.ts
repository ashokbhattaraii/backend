import { Module } from '@nestjs/common';
import { RAGController } from '@modules/rag/rag.controller';
import { RAGService } from '@modules/rag/rag.service';
import { QueryHistoryModule } from '@modules/query-history/query-history.module';
import { WorkspaceApiKeyModule } from '@modules/workspace-api-key/workspace-api-key.module';
import { PrismaModule } from '@prisma/prisma.module';
import { WorkspaceMcpToolModule } from '@modules/workspace-mcp-tools/workspace-mcptool.module';
import { McpToolModule } from '@modules/mcp-tool/mcp-tool.module';

@Module({
  imports: [
    QueryHistoryModule,
    WorkspaceApiKeyModule,
    PrismaModule,
    WorkspaceMcpToolModule,
    McpToolModule,
  ],
  controllers: [RAGController],
  providers: [RAGService],
  exports: [RAGService],
})
export class RAGModule {}
