import { Controller } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { WorkspaceMcpServerService } from './workspace-mcpserver-service';

@ApiTags('Workspace MCP server')
@Controller('workspace-mcpserver')
export class WorkspaceMcpServerController {
  constructor(private readonly workspaceMcpserverservice: WorkspaceMcpServerService) {}
}
