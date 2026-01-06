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
  Put,
} from '@nestjs/common';
import { ApiExtraModels, ApiTags } from '@nestjs/swagger';
import { MCPClientService } from '../mcp-tool/mcp-client.service';
import { McpServerService } from './mcp-server.service';

import { CreateMcpServerDto } from './dto';
import {
  ApiCreateMcpServer,
  ApiDeleteMcpServer,
  ApiGetMcpServer,
  ApiListMcpServers,
  ApiSyncServerTools,
  ApiToggleMcpServer,
  ApiToggleMcpTool,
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
  async createMcpServer(@Body() dto: CreateMcpServerDto) {
    const { name, url, authentication, sectorName } = dto;
    return this.mcpServerService.createMcpServer(name, url, authentication ?? {}, sectorName);
  }

  @Get()
  @ApiListMcpServers()
  async listMcpServers() {
    return this.mcpServerService.listMcpServers();
  }

  @Get(':id')
  @ApiGetMcpServer()
  async getMcpServerById(@Param('id') id: string) {
    return this.mcpServerService.getMcpServerById(id);
  }

  @Get('sector/:sectorName')
  async getMcpServerBySectorName(@Param('sectorName') sectorName: string) {
    return this.mcpServerService.getMcpServerBySectorName(sectorName);
  }

  @Put(':id')
  @ApiUpdateMcpServer()
  async updateMcpServer(@Param('id') id: string, @Body() dto: Partial<CreateMcpServerDto>) {
    return this.mcpServerService.updateMcpServer(id, dto);
  }

  @Patch(':id')
  @ApiToggleMcpServer()
  async toggleMcpServer(@Param('id') id: string) {
    return this.mcpServerService.toggleMcpServer(id);
  }

  @Delete(':id')
  @ApiDeleteMcpServer()
  async deleteMcpServer(@Param('id') id: string) {
    return this.mcpServerService.deleteMcpServer(id);
  }

  @Post(':id/tools/sync')
  @ApiSyncServerTools()
  async syncServerTools(@Param('id') id: string) {
    const fullServer = await this.mcpServerService.getMcpServerWithAuthById(id);
    if (!fullServer) {
      throw new HttpException('MCP Server not found', HttpStatus.NOT_FOUND);
    }

    const authentication = (fullServer.authentication as Record<string, string>) || {};
    return this.mcpServerService.syncToolsFromServer(id, fullServer.url, authentication);
  }

  @Patch(':serverId/tools/:toolId/toggle')
  @ApiToggleMcpTool()
  async toggleMcpTool(@Param('serverId') serverId: string, @Param('toolId') toolId: string) {
    return this.mcpServerService.toggleMcpTool(serverId, toolId);
  }
}
