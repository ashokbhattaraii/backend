import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ParseUuidPipe } from '@common/pipes/parse-uuid.pipe';
import { UUID } from 'node:crypto';
import { WorkspaceMcpServerService } from './workspace-mcpserver-service';
import {
  ApiCreateWorkspaceMcpserver,
  ApiDeleteWorkspaceMcpserver,
  ApiGetWorkspaceMcpserver,
  ApiListWorkspaceMcpserver,
  ApiToggleWorkspaceMcpserver,
  ApiUpdateWorkspaceMcpserver,
} from './workspace-mcpserver-docs';
import { McpServer } from '@prisma-client';
import { McpServerService } from '@modules/mcp-server/mcp-server.service';
import {
  CreateWorkspaceMcpServerDto,
  ToggleWorkspaceMcpServerDto,
  UpdateWorkspaceMcpServerDto,
} from './dto';

@ApiTags('Workspace MCP Server')
@Controller('workspaces/:workspaceId/mcp-servers')
export class WorkspaceMcpServerController {
  constructor(
    private readonly workspaceMcpserverservice: WorkspaceMcpServerService,
    private readonly mcpServerService: McpServerService,
  ) {}

  @Post()
  @ApiCreateWorkspaceMcpserver()
  async createWorkspaceMcpserver(
    @Param('workspaceId', ParseUuidPipe) workspaceId: UUID,
    @Body() body: CreateWorkspaceMcpServerDto,
  ) {
    return this.workspaceMcpserverservice.createWorkspaceMcpserver(
      workspaceId,
      body.mcpServerId,
      body.authentication,
    );
  }

  @Get()
  @ApiListWorkspaceMcpserver()
  async listWorkspaceMcpservers(@Param('workspaceId', ParseUuidPipe) workspaceId: UUID) {
    return this.workspaceMcpserverservice.listWorkspaceMcpservers(workspaceId);
  }

  @Get('available')
  @ApiListWorkspaceMcpserver()
  async listAvailableServers(@Param('workspaceId', ParseUuidPipe) workspaceId: UUID) {
    return this.workspaceMcpserverservice.listAvailableServers(workspaceId);
  }

  @Get(':id')
  @ApiGetWorkspaceMcpserver()
  async getWorkspaceMcpserver(
    @Param('workspaceId', ParseUuidPipe) workspaceId: UUID,
    @Param('id', ParseUuidPipe) id: UUID,
  ) {
    return this.workspaceMcpserverservice.getWorkspaceMcpserverById(id, workspaceId);
  }

  @Patch(':id/toggle')
  @ApiToggleWorkspaceMcpserver()
  async toggleWorkspaceMcpserver(
    @Param('workspaceId', ParseUuidPipe) workspaceId: UUID,
    @Param('id', ParseUuidPipe) id: UUID,
    @Body() dto: ToggleWorkspaceMcpServerDto,
  ) {
    return this.workspaceMcpserverservice.toggleWorkspaceMcpserver(id, workspaceId, dto);
  }

  @Patch(':id')
  @ApiUpdateWorkspaceMcpserver()
  async updateWorkspaceMcpserver(
    @Param('workspaceId', ParseUuidPipe) workspaceId: UUID,
    @Param('id', ParseUuidPipe) id: UUID,
    @Body() dto: UpdateWorkspaceMcpServerDto,
  ) {
    return this.workspaceMcpserverservice.updateWorkspaceMcpserver(
      id,
      workspaceId,
      dto.authentication,
    );
  }

  @Delete(':id')
  @ApiDeleteWorkspaceMcpserver()
  async deleteWorkspaceMcpserver(
    @Param('workspaceId', ParseUuidPipe) workspaceId: UUID,
    @Param('id', ParseUuidPipe) id: UUID,
  ) {
    return this.workspaceMcpserverservice.deleteWorkspaceMcpserver(id, workspaceId);
  }
}
