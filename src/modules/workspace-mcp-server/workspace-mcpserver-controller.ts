import { Body, Controller, Delete, Get, Param, Patch, Post, Req } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { WorkspaceMcpServerService } from './workspace-mcpserver-service';
import {
  ApiCreateWorkspaceMcpserver,
  ApiDeleteWorkspaceMcpserver,
  ApiGetWorkspaceMcpserver,
  ApiListWorkspaceMcpserver,
  ApiToggleWorkspaceMcpserver,
  ApiUpdateWorkspaceMcpserver,
} from './workspace-mcpserver-docs';

@ApiTags('Workspace MCP server')
@Controller('workspace-mcpserver')
export class WorkspaceMcpServerController {
  constructor(private readonly workspaceMcpserverservice: WorkspaceMcpServerService) {}
  @Post()
  @ApiCreateWorkspaceMcpserver()
  async createWorkspaceMcpserver(
    @Req() req: { workspace: { id: string } },
    @Body() body: { mcpServerId: string; authentication: Record<string, string> },
  ) {
    return this.workspaceMcpserverservice.createWorkspaceMcpserver(
      req.workspace.id,
      body.mcpServerId,
      body.authentication,
    );
  }

  @Get()
  @ApiListWorkspaceMcpserver()
  async listWorkspaceMcpservers(@Req() req: { workspace: { id: string } }) {
    return this.workspaceMcpserverservice.listWorkspaceMcpservers(req.workspace.id);
  }

  @Get(':id')
  @ApiGetWorkspaceMcpserver()
  async getWorkspaceMcpserver(@Param('id') id: string, @Req() req: { workspace: { id: string } }) {
    return this.workspaceMcpserverservice.getWorkspaceMcpserverById(id, req.workspace.id);
  }

  @Patch(':id/toggle')
  @ApiToggleWorkspaceMcpserver()
  async toggleWorkspaceMcpserver(
    @Param('id') id: string,
    @Req() req: { workspace: { id: string } },
    @Body() dto: { isActive: boolean },
  ) {
    return this.workspaceMcpserverservice.toggleWorkspaceMcpserver(id, req.workspace.id, dto);
  }

  @Patch(':id')
  @ApiUpdateWorkspaceMcpserver()
  async updateWorkspaceMcpserver(
    @Param('id') id: string,
    @Req() req: { workspace: { id: string } },
    @Body() authentication: Record<string, string>,
  ) {
    return this.workspaceMcpserverservice.updateWorkspaceMcpserver(
      id,
      req.workspace.id,
      authentication,
    );
  }

  @Delete(':id')
  @ApiDeleteWorkspaceMcpserver()
  async deleteWorkspaceMcpserver(
    @Param('id') id: string,
    @Req() req: { workspace: { id: string } },
  ) {
    return this.workspaceMcpserverservice.deleteWorkspaceMcpserver(id, req.workspace.id);
  }
}
