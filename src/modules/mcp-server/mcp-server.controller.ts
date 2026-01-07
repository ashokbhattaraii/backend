import { ParseUuidPipe } from '@common/pipes/parse-uuid.pipe';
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
@ApiTags('MCP Server')
@Controller('mcp-servers')
@ApiExtraModels(CreateMcpServerDto, UpdateMcpServerDto, UpdateMcpToolDto)
export class McpServerController {
  constructor(private readonly mcpServerService: McpServerService) {}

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
  updateMcpServer(@Param('id', ParseUuidPipe) id: string, @Body() dto: UpdateMcpServerDto) {
    return this.mcpServerService.updateMcpServer(id, dto as Prisma.McpServerUpdateInput);
  }

  @Delete(':id')
  @ApiDeleteMcpServer()
  async deleteMcpServer(@Param('id', ParseUuidPipe) id: string) {
    return this.mcpServerService.deleteMcpServer(id);
  }

  @Post(':id/tools/sync')
  @ApiSyncServerTools()
  async syncServerTools(@Param('id', ParseUuidPipe) id: string): Promise<SyncToolsResponse> {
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
    @Body() dto: UpdateMcpToolDto,
  ) {
    return this.mcpServerService.updateMcpTool(id, toolId, dto as Prisma.McpToolUpdateInput);
  }
}
