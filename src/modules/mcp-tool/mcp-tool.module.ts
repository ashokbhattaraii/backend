import { Module } from '@nestjs/common';
import { PrismaModule } from '@prisma/prisma.module';
import { McpServerModule } from '../mcp-server/mcp-server.module';
import { MCPClientService } from './mcp-client.service';
import { McpToolService } from './mcp-tool.service';

@Module({
  imports: [PrismaModule, McpServerModule],
  controllers: [],
  providers: [McpToolService, MCPClientService],
  exports: [McpToolService, MCPClientService],
})
export class McpToolModule {}
