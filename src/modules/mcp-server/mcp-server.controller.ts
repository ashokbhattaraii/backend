import { ParseUuidPipe } from '@common/pipes/parse-uuid.pipe';
import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiExtraModels, ApiTags } from '@nestjs/swagger';
import { Prisma } from '@prisma-client';
import { McpServerService } from './mcp-server.service';

import { UpdateMcpToolDto } from '@modules/mcp-tool/mcp-tool.interface';
import { CreateMcpServerDto, UpdateMcpServerDto } from './dto';
import { SyncToolsResponse } from './mcp-server.interface';
import {
  ApiCreateMcpServer,
  ApiDeleteMcpServer,
  ApiGetMcpServer,
  ApiListMcpServers,
  ApiSyncServerTools,
  ApiUpdateMcpServer,
  ApiUpdateMcpTool,
} from './mcp-server.docs';
import { UUID } from 'crypto';
@ApiTags('MCP Server')
@Controller('mcp-servers')
@ApiExtraModels(CreateMcpServerDto, UpdateMcpServerDto, UpdateMcpToolDto)
export class McpServerController {
  constructor(private readonly mcpServerService: McpServerService) {}

  @Post()
  @ApiCreateMcpServer()
  createMcpServer(@Body() dto: CreateMcpServerDto) {
    console.log('Received DTO for creating MCP server:', dto);
    return this.mcpServerService.createMcpServer({
      ...dto,
      authentication: dto.authentication ?? {},
    });
  }

  @Get()
  @ApiListMcpServers()
  listMcpServers() {
    return this.mcpServerService.listMcpServers();
  }

  @Get(':id')
  @ApiGetMcpServer()
  getMcpServerById(@Param('id', ParseUuidPipe) id: UUID) {
    return this.mcpServerService.getMcpServerById(id);
  }

  @Get('sectors/:sectorName')
  getMcpServerBySectorName(@Param('sectorName') sectorName: string) {
    return this.mcpServerService.getMcpServerBySectorName(sectorName);
  }

  @Patch(':id')
  @ApiUpdateMcpServer()
  updateMcpServer(@Param('id', ParseUuidPipe) id: UUID, @Body() dto: UpdateMcpServerDto) {
    return this.mcpServerService.updateMcpServer(id, dto as Prisma.McpServerUpdateInput);
  }

  @Delete(':id')
  @ApiDeleteMcpServer()
  async deleteMcpServer(@Param('id', ParseUuidPipe) id: UUID) {
    return this.mcpServerService.deleteMcpServer(id);
  }

  @Post(':id/tools/sync')
  @ApiSyncServerTools()
  syncServerTools(@Param('id', ParseUuidPipe) id: UUID): Promise<SyncToolsResponse> {
    return this.mcpServerService.syncServerTools(id);
  }

  @Patch(':id/tools/:toolId')
  @ApiUpdateMcpTool()
  updateMcpTool(
    @Param('id', ParseUuidPipe) id: UUID,
    @Param('toolId', ParseUuidPipe) toolId: UUID,
    @Body() dto: UpdateMcpToolDto,
  ) {
    return this.mcpServerService.updateMcpTool(id, toolId, dto as Prisma.McpToolUpdateInput);
  }
}
