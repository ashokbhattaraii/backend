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
import { MCPClientService } from '../mcp-tool/mcp-client.service';
import { McpServerService } from './mcp-server.service';

import { CreateMcpServerDto, UpdateMcpServerDto, UpdateMcpToolDto } from './dto';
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
@ApiExtraModels(CreateMcpServerDto, UpdateMcpServerDto, UpdateMcpToolDto)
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

  @Patch(':id')
  @ApiUpdateMcpServer()
  async updateMcpServer(@Param('id') id: string, @Body() dto: UpdateMcpServerDto) {
    // Convert DTO to Prisma type
    const data: Prisma.McpServerUpdateInput = {
      ...(dto.name !== undefined && { name: dto.name }),
      ...(dto.url !== undefined && { url: dto.url }),
      ...(dto.sectorName !== undefined && { sectorName: dto.sectorName }),
      ...(dto.isActive !== undefined && { isActive: dto.isActive }),
      ...(dto.authentication !== undefined && { authentication: dto.authentication }),
    };
    return this.mcpServerService.updateMcpServer(id, data);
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

  @Patch(':id/tools/:toolId')
  @ApiUpdateMcpTool()
  async updateMcpTool(
    @Param('id') id: string,
    @Param('toolId') toolId: string,
    @Body() dto: UpdateMcpToolDto,
  ) {
    // Convert DTO to Prisma type
    const data: Prisma.McpToolUpdateInput = {
      ...(dto.isActive !== undefined && { isActive: dto.isActive }),
      ...(dto.description !== undefined && { description: dto.description }),
    };
    return this.mcpServerService.updateMcpTool(id, toolId, data);
  }
}
