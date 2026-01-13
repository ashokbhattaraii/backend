import { Module } from '@nestjs/common';
import { PrismaModule } from '@prisma/prisma.module';
import { McpServerModule } from '../mcp-server/mcp-server.module';
import { MCPClientUtils } from './mcp-client.utils';

@Module({
  imports: [PrismaModule, McpServerModule],
  providers: [MCPClientUtils],
  exports: [MCPClientUtils],
})
export class McpToolModule {}
