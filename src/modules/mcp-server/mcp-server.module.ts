import { Module } from '@nestjs/common';
import { McpServerController } from './mcp-server.controller';
import { McpServerService } from './mcp-server.service';
import { PrismaModule } from '@prisma/prisma.module';
import { MCPClientService } from '../mcp-tool/mcp-client.service';

@Module({
  imports: [PrismaModule],
  controllers: [McpServerController],
  providers: [McpServerService, MCPClientService],
  exports: [McpServerService],
})
export class McpServerModule {}
