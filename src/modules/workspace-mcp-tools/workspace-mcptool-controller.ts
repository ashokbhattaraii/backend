import { Body, Controller, Get, Param, Patch } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { WorkspaceMcpToolService } from './workspace-mcptool-service';
import * as WorkspaceDocs from '../workspace/workspace.docs';
import { ApiGetToolsByWorkspaceId } from './workspace-mcptool-docs';
import { McpServerService } from '@modules/mcp-server/mcp-server.service';
import { ToggleWorkspaceMcpToolDto } from './dto';
import { UUID } from 'crypto';

@ApiTags('Workspace MCP Tools')
@Controller('workspaces/:workspaceId/tools')
export class WorkspaceMcpToolsController {
  constructor(
    private readonly workspaceMcpToolService: WorkspaceMcpToolService,
    private readonly mcpServerService: McpServerService,
  ) {}

  @Get('')
  @ApiGetToolsByWorkspaceId()
  getMcpServersWithToolsByWorkspaceId(@Param('workspaceId') workspaceId: UUID) {
    return this.mcpServerService.getMcpServerByWorkspaceId(workspaceId);
  }

  @Patch(':toolId')
  @WorkspaceDocs.ApiWorkspaceToolsToggle()
  toggleToolForWorkspace(
    @Param('workspaceId') workspaceId: string,
    @Param('toolId') toolId: string,
    @Body() dto: ToggleWorkspaceMcpToolDto,
  ) {
    return this.workspaceMcpToolService.toggleToolForWorkspace(workspaceId, toolId, dto);
  }
}
