import { Body, Controller, Delete, Get, Headers, HttpException } from '@nestjs/common';
import { HttpStatus, Param, Patch, Post, Put, Req, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ContextualRoles } from '@common/decorators/role.decorator';
import { ContextualRolesGuard } from '@common/guards/contextual-roles.guard';
import { ParseUuidPipe } from '@common/pipes/parse-uuid.pipe';
import { FastifyMultipartFile } from '@common/types/multipart';
import {
  persistMultipartFile,
  requestMultipartFile,
  validateMultipartFile,
} from '@common/utils/multipart-upload.util';
import { getWorkspaceImagesDirPath } from '@common/utils/upload-path.util';
import { FastifyMultipartOptions } from '@fastify/multipart';
import {
  AddUserDto,
  CreateWorkspaceDto,
  RemoveUserDto,
  SetSystemPromptDto,
  UpdateWorkspaceDto,
  UpdateWorkspaceSettingsDto,
} from '@modules/workspace/dto';
import { WorkspaceService } from '@modules/workspace/workspace.service';
import * as WorkspaceDocs from './workspace.docs';
import { WorkspaceMcpToolService } from '@modules/workspace-mcp-tools/workspace-mcptool-service';
import { ApiGeToolsByWorkspaceId } from '@modules/mcp-server/mcp-server.docs';
import { McpServerService } from '@modules/mcp-server/mcp-server.service';

@ApiTags('Workspace')
@Controller('workspaces')
@UseGuards(ContextualRolesGuard)
export class WorkspaceController {
  constructor(
    private readonly workspaceService: WorkspaceService,
    private readonly workspaceMcpToolService: WorkspaceMcpToolService,
    private readonly mcpServerService: McpServerService,
  ) {}

  private static readonly IMAGE_SIZE_LABEL = '10MB';
  private static readonly IMAGE_MIME_TYPES = [
    'image/png',
    'image/jpeg',
    'image/jpg',
    'image/webp',
    'image/svg+xml',
  ];

  /**
   * Get user's workspaces for dashboard navigation
   * Used by both Admin and Member dashboards to show available workspaces
   */
  @Get('my-workspaces')
  @WorkspaceDocs.ApiGetMyWorkspaces()
  async getMyWorkspaces(@Req() req: { user: { id: string } }) {
    return this.workspaceService.getUserWorkspaces(req.user.id);
  }

  @Post(':workspaceId/photo')
  @WorkspaceDocs.ApiUploadWorkspacePhoto()
  @ContextualRoles({ roles: ['ORG_ADMIN', 'WORKSPACE_ADMIN'] })
  async uploadWorkspacePhoto(
    @Param('workspaceId') workspaceId: string,
    @Req()
    req: {
      user: { id: string };
      file: (options?: FastifyMultipartOptions) => Promise<FastifyMultipartFile | undefined>;
    },
  ) {
    const workspace = await this.workspaceService.ensureWorkspaceAdminAccess(
      workspaceId,
      req.user.id,
    );

    if (!workspace.orgId) {
      throw new HttpException(
        'Workspace does not belong to an organization.',
        HttpStatus.BAD_REQUEST,
      );
    }

    await this.workspaceService.removeWorkspaceImage(workspaceId);

    // Request file
    const mpFile = await requestMultipartFile({
      fileRequestFn: req.file.bind(req) as (
        options?: FastifyMultipartOptions,
      ) => Promise<FastifyMultipartFile | undefined>,
    });

    // Validate file (presence and MIME type)
    const file = validateMultipartFile({
      file: mpFile,
      allowedMimeTypes: WorkspaceController.IMAGE_MIME_TYPES,
      resourceLabel: 'workspace photo',
    });

    // Save file to disk
    const { relativePath, filename } = await persistMultipartFile({
      file,
      destinationDir: getWorkspaceImagesDirPath(workspace.orgId, workspaceId),
      sizeLimitLabel: WorkspaceController.IMAGE_SIZE_LABEL,
      cleanupEmptyDirOnFailure: true,
    });
    await this.workspaceService.updateWorkspace(workspaceId, {
      url: relativePath,
    });
    return {
      message: 'Workspace photo uploaded successfully.',
      url: relativePath,
      filename,
    };
  }

  @Delete(':workspaceId/remove-image')
  @WorkspaceDocs.ApiRemoveWorkspaceImage()
  async removeWorkspaceImage(
    @Param('workspaceId') workspaceId: string,
    @Req() req: { user: { id: string } },
  ) {
    await this.workspaceService.ensureWorkspaceAdminAccess(workspaceId, req.user.id);
    // Remove logo from DB and filesystem
    await this.workspaceService.removeWorkspaceImage(workspaceId);
    return { message: 'Workspace image removed successfully.' };
  }

  @Get('settings')
  @WorkspaceDocs.ApiGetWorkspaceSettings()
  @ContextualRoles({
    roles: ['ORG_ADMIN', 'WORKSPACE_ADMIN', 'WORKSPACE_MEMBER'],
  })
  async getWorkspaceSettings(@Headers('x-tenant-id') tenantId: string) {
    if (!tenantId) {
      throw new HttpException('Workspace not found in request.', HttpStatus.BAD_REQUEST);
    }
    return this.workspaceService.getWorkspaceSettings(tenantId);
  }

  /**
   * PRD Section 3.3: Create workspace under organization
   * Only ORG_ADMIN can create workspaces, creator becomes WORKSPACE_ADMIN
   */
  @Post()
  @WorkspaceDocs.ApiCreateWorkspace()
  @ContextualRoles({ roles: ['ORG_ADMIN', 'WORKSPACE_ADMIN'] })
  createWorkspace(@Body() dto: CreateWorkspaceDto, @Req() req: { user: { id: string } }) {
    return this.workspaceService.createWorkspace(
      dto.name,
      dto.description || '',
      dto.sector || '',
      req.user.id,
    );
  }

  /**
   * Invite members to workspace
   * WORKSPACE_ADMIN can invite users by email to join workspace
   * System generates invitation token and sends email
   */
  @Post('invite')
  @WorkspaceDocs.ApiInviteWorkspaceMember()
  @ContextualRoles({ roles: ['WORKSPACE_ADMIN', 'ORG_ADMIN'] })
  inviteUser(
    @Body() dto: AddUserDto,
    @Req()
    req: {
      workspace: { id: string };
      user: { id: string };
    },
  ) {
    const workspaceId = req?.workspace?.id;
    if (!workspaceId) {
      throw new HttpException('Workspace not found in request.', HttpStatus.BAD_REQUEST);
    }
    return this.workspaceService.addUser(workspaceId, req.user.id, dto);
  }

  /**
   * List workspace members
   * Accessible to workspace members and admins
   */
  @Get(':workspaceId/members')
  @WorkspaceDocs.ApiGetWorkspaceMembers()
  getMembers(@Param('workspaceId', ParseUuidPipe) workspaceId: string) {
    return this.workspaceService.getWorkspaceMembers(workspaceId);
  }

  @Patch(':workspaceId')
  @WorkspaceDocs.ApiUpdateWorkspace()
  @ContextualRoles({ roles: ['ORG_ADMIN', 'WORKSPACE_ADMIN'] })
  updateWorkspace(@Param('workspaceId') workspaceId: string, @Body() dto: UpdateWorkspaceDto) {
    return this.workspaceService.updateWorkspace(workspaceId, dto);
  }

  @Delete(':workspaceId')
  @WorkspaceDocs.ApiDeleteWorkspace()
  @ContextualRoles({ roles: ['ORG_ADMIN', 'WORKSPACE_ADMIN'] })
  async deleteWorkspace(
    @Param('workspaceId') workspaceId: string,
    @Req() req: { user: { id: string } },
  ) {
    return this.workspaceService.deleteWorkspace(workspaceId, req.user.id);
  }

  /* update workspace setting*/
  @Put('settings')
  @WorkspaceDocs.ApiUpdateWorkspaceSettings()
  @ContextualRoles({ roles: ['ORG_ADMIN', 'WORKSPACE_ADMIN'] })
  async updateWorkspaceSettings(
    @Headers('x-tenant-id') tenantId: string,
    @Body() data: UpdateWorkspaceSettingsDto,
  ) {
    return this.workspaceService.updateWorkspaceSettings(tenantId, data);
  }

  /**
   * PRD Section 3.4: Remove member from workspace
   * WORKSPACE_ADMIN can remove users from workspace
   * Cannot remove self or other workspace admins
   */
  @Delete(':workspaceId/remove-user')
  @WorkspaceDocs.ApiRemoveUserFromWorkspace()
  @ContextualRoles({ roles: ['WORKSPACE_ADMIN', 'ORG_ADMIN'] })
  removeUser(
    @Param('workspaceId', ParseUuidPipe) workspaceId: string,
    @Body() dto: RemoveUserDto,
    @Req() req: { user: { id: string } },
  ) {
    return this.workspaceService.removeUser(workspaceId, req.user.id, dto);
  }

  @Post('/settings/systemPrompt')
  @WorkspaceDocs.ApiSetSystemPrompt()
  setSystemPrompt(
    @Req()
    req: {
      user: { id: string };
      workspace: { id: string };
    },
    @Body() dto: SetSystemPromptDto,
  ) {
    return this.workspaceService.setSystemPrompt(req.workspace.id, dto.systemPrompt);
  }

  @Get(':workspaceId/tools')
  @ApiGeToolsByWorkspaceId()
  getMcpServersWithToolsByWorkspaceId(@Param('workspaceId') workspaceId: string) {
    return this.mcpServerService.getMcpServerByWorkspaceId(workspaceId);
  }

  @Get(':workspaceId/disabled-tools')
  // @WorkspaceDocs.ApiGetDisabledToolsForWorkspace()
  getDisabledToolsForWorkspace(@Param('workspaceId') workspaceId: string) {
    return this.workspaceMcpToolService.getDisabledToolsForWorkspace(workspaceId);
  }

  @Patch(':workspaceId/tools/:toolId')
  @WorkspaceDocs.ApiWorkspaceToolsToggle()
  toggleToolForWorkspace(
    @Param('workspaceId') workspaceId: string,
    @Param('toolId') toolId: string,
    @Body() dto: { enabled: boolean },
  ) {
    return this.workspaceMcpToolService.toggleToolForWorkspace(workspaceId, toolId, dto);
  }
}
