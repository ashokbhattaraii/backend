import { ApiExtraModels, ApiTags } from '@nestjs/swagger';
import { Body, Controller, Delete, Get, Param, Patch, Post, Put } from '@nestjs/common';
import { McpServerService } from './mcp-server.service';

import {
  ApiCreateMcpServer,
  ApiDeleteMcpServer,
  ApiGetMcpServer,
  ApiListMcpServers,
  ApiToggleMcpServer,
  ApiUpdateMcpServer,
} from './mcp-server.docs';
import { CreateMcpServerDto } from './dto';
@ApiTags('MCP Server')
@Controller('mcp-servers')
@ApiExtraModels(CreateMcpServerDto)
export class McpServerController {
  constructor(private readonly mcpServerService: McpServerService) {}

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
}
