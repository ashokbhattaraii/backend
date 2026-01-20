import { Module } from '@nestjs/common';
import { PrismaModule } from '@prisma/prisma.module';
import { WorkspaceMcpServerService } from './workspace-mcpserver-service';
import { WorkspaceMcpServerController } from './workspace-mcpserver-controller';
import { McpServerModule } from '@modules/mcp-server/mcp-server.module';

@Module({
  imports: [PrismaModule, McpServerModule],
  providers: [WorkspaceMcpServerService],
  controllers: [WorkspaceMcpServerController],
  exports: [WorkspaceMcpServerService],
})
export class WorkspaceMcpServerModule {}
