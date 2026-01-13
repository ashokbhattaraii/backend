import { Module } from '@nestjs/common';
import { McpServerController } from './mcp-server.controller';
import { McpServerService } from './mcp-server.service';
import { PrismaModule } from '@prisma/prisma.module';
import { MCPClientUtils } from '../mcp-tool/mcp-client.utils';

@Module({
  imports: [PrismaModule],
  controllers: [McpServerController],
  providers: [McpServerService, MCPClientUtils],
  exports: [McpServerService],
})
export class McpServerModule {}
