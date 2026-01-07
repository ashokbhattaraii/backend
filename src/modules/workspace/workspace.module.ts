import { Module } from '@nestjs/common';
import { WorkspaceService } from '@modules/workspace/workspace.service';
import { WorkspaceController } from '@modules/workspace/workspace.controller';
import { PrismaModule } from '@prisma/prisma.module';
import { InvitationModule } from '@modules/invitation/invitation.module';
import { EmbeddingModule } from '@modules/embedding/embedding.module';
import { WorkspaceMcpToolModule } from '@modules/workspace-mcp-tools/workspace-mcptool.module';
import { McpServerModule } from '@modules/mcp-server/mcp-server.module';

@Module({
  imports: [
    PrismaModule,
    InvitationModule,
    EmbeddingModule,
    WorkspaceMcpToolModule,
    McpServerModule,
  ],
  providers: [WorkspaceService],
  controllers: [WorkspaceController],
  exports: [WorkspaceService],
})
export class WorkspaceModule {}
