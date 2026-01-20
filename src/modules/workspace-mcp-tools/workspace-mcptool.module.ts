import { Module } from '@nestjs/common';
import { PrismaModule } from '@prisma/prisma.module';
import { WorkspaceMcpToolService } from './workspace-mcptool-service';
import { McpServerModule } from '@modules/mcp-server/mcp-server.module';
import { WorkspaceMcpToolsController } from './workspace-mcptool-controller';

@Module({
  imports: [PrismaModule, McpServerModule],
  providers: [WorkspaceMcpToolService],
  controllers: [WorkspaceMcpToolsController],
  exports: [WorkspaceMcpToolService],
})
export class WorkspaceMcpToolModule {}
