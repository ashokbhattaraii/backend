import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '@prisma/prisma.service';
import { McpServerService } from '../mcp-server/mcp-server.service';
import { MCPClientService } from './mcp-client.service';

@Injectable()
export class McpToolService {
  private readonly logger = new Logger(McpToolService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mcpClient: MCPClientService,
    private readonly mcpServerService: McpServerService,
  ) {}
}
