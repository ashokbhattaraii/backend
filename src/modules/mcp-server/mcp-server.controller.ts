import { ApiExtraModels, ApiTags } from '@nestjs/swagger';
import { Body, Controller, Delete, Get, Param, Post } from '@nestjs/common';
import { McpServerService } from './mcp-server.service';

// {
// "name":"Banking MCP",
// "url":"http://localhost:8000/mcp",
// "mcpAuthToken":"mysecretpassword",
// "sectorName":"banking"
// }

import {
  ApiCreateMcpServer,
  ApiDeleteMcpServer,
  ApiGetMcpServer,
  ApiListMcpServers,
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
    const { name, url, mcpAuthToken, sectorName } = dto;
    return this.mcpServerService.createMcpServer(name, url, mcpAuthToken!, sectorName!);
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
  @Delete(':id')
  @ApiDeleteMcpServer()
  async deleteMcpServer(@Param('id') id: string) {
    return this.mcpServerService.deleteMcpServer(id);
  }
}
