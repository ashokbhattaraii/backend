import {
  Body,
  Controller,
  Delete,
  Get,
  HttpException,
  HttpStatus,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiExtraModels, ApiTags } from '@nestjs/swagger';
import { Prisma } from '@prisma-client';
import { ParseUuidPipe } from '@common/pipes/parse-uuid.pipe';
import { MCPClientService } from '@modules/mcp-tool/mcp-client.service';
import { McpServerService } from './mcp-server.service';

import { CreateMcpServerDto } from './dto';
import {
  ApiCreateMcpServer,
  ApiDeleteMcpServer,
  ApiGetMcpServer,
  ApiListMcpServers,
  ApiSyncServerTools,
  ApiUpdateMcpTool,
  ApiUpdateMcpServer,
} from './mcp-server.docs';
@ApiTags('MCP Server')
@Controller('mcp-servers')
@ApiExtraModels(CreateMcpServerDto)
export class McpServerController {
  constructor(
    private readonly mcpServerService: McpServerService,
    private readonly mcpClient: MCPClientService,
  ) {}

  @Post()
  @ApiCreateMcpServer()
  createMcpServer(@Body() dto: CreateMcpServerDto) {
    const { name, url, authentication, sectorName } = dto;
    return this.mcpServerService.createMcpServer(name, url, authentication ?? {}, sectorName);
  }

  @Get()
  @ApiListMcpServers()
  listMcpServers() {
    return this.mcpServerService.listMcpServers();
  }

  @Get(':id')
  @ApiGetMcpServer()
  getMcpServerById(@Param('id', ParseUuidPipe) id: string) {
    return this.mcpServerService.getMcpServerById(id);
  }

  @Get('sectors/:sectorName')
  getMcpServerBySectorName(@Param('sectorName') sectorName: string) {
    return this.mcpServerService.getMcpServerBySectorName(sectorName);
  }

  @Patch(':id')
  @ApiUpdateMcpServer()
  updateMcpServer(
    @Param('id', ParseUuidPipe) id: string,
    @Body() data: Partial<Prisma.McpServerUpdateInput>,
  ) {
    return this.mcpServerService.updateMcpServer(id, data);
  }

  @Delete(':id')
  @ApiDeleteMcpServer()
  async deleteMcpServer(@Param('id', ParseUuidPipe) id: string) {
    return this.mcpServerService.deleteMcpServer(id);
  }

  @Post(':id/tools/sync')
  @ApiSyncServerTools()
  async syncServerTools(@Param('id', ParseUuidPipe) id: string) {
    const fullServer = await this.mcpServerService.getMcpServerWithAuthById(id);
    if (!fullServer) {
      throw new HttpException('MCP Server not found', HttpStatus.NOT_FOUND);
    }

    const authentication = (fullServer.authentication as Record<string, string>) || {};
    return this.mcpServerService.syncToolsFromServer(id, fullServer.url, authentication);
  }

  @Patch(':id/tools/:toolId')
  @ApiUpdateMcpTool()
  updateMcpTool(
    @Param('id', ParseUuidPipe) id: string,
    @Param('toolId', ParseUuidPipe) toolId: string,
    @Body() data: Partial<Prisma.McpToolUpdateInput>,
  ) {
    return this.mcpServerService.updateMcpTool(id, toolId, data);
  }
}
