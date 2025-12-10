import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpException,
  HttpStatus,
  Param,
  Patch,
  Post,
  Put,
  Req,
} from '@nestjs/common';
import {
  ApiBody,
  ApiConsumes,
  ApiHeader,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';

import { FastifyMultipartOptions } from '@fastify/multipart';
import { applyDecorators, UseGuards as NestUseGuards } from '@nestjs/common';
import { ContextualRolesGuard } from '@common/guards/contextual-roles.guard';
import { getWorkspaceImagesDirPath } from '@common/utils/upload-path.util';
import { ContextualRoles } from '@common/decorators/role.decorator';
import { ParseUuidPipe } from '@common/pipes/parse-uuid.pipe';
import { FastifyMultipartFile } from '@common/types/multipart';
import {
  persistMultipartFile,
  requestMultipartFile,
  validateMultipartFile,
} from '@common/utils/multipart-upload.util';
import {
  AddUserDto,
  CreateWorkspaceDto,
  RemoveUserDto,
  SetSystemPromptDto,
  UpdateWorkspaceDto,
  UpdateWorkspaceSettingsDto,
} from '@modules/workspace/dto';
import { WorkspaceService } from '@modules/workspace/workspace.service';

@ApiTags('Workspace')
@Controller('workspaces')
@UseGuards(ContextualRolesGuard)
export class WorkspaceController {
  constructor(private readonly workspaceService: WorkspaceService) {}

  private static readonly IMAGE_SIZE_LABEL = '10MB';
  private static readonly IMAGE_MIME_TYPES = [
    'image/png',
    'image/jpeg',
    'image/jpg',
    'image/webp',
    'image/svg+xml',
  ];

  /**
   * PRD Section 3.5: Get user's workspaces for dashboard navigation
   * Used by both Admin and Member dashboards to show available workspaces
   */
  @Get('my-workspaces')
  @ApiOperation({
    summary: 'List all workspaces for current user',
    description:
      'Returns workspaces user has access to, used for dashboard navigation',
  })
  @ApiResponse({
    status: 200,
    description: 'User workspaces and organizations.',
  })
  async getMyWorkspaces(@Req() req: { user: { id: string } }) {
    return this.workspaceService.getUserWorkspaces(req.user.id);
  }

  @Post(':workspaceId/photo')
  @ApiOperation({
    summary: 'Upload workspace photo (max 10MB)',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
        },
      },
    },
  })
  @ContextualRoles({ roles: ['ORG_ADMIN', 'WORKSPACE_ADMIN'] })
  async uploadWorkspacePhoto(
    @Param('workspaceId') workspaceId: string,
    @Req()
    req: {
      user: { id: string };
      file: (
        options?: FastifyMultipartOptions,
      ) => Promise<FastifyMultipartFile | undefined>;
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
      fileRequestFn: req.file.bind(req),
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

    await this.workspaceService.updateWorkspace(
      workspaceId,
      { url: relativePath },
      req.user.id,
    );

    return {
      message: 'Workspace photo uploaded successfully.',
      url: relativePath,
      filename,
    };
  }

  @Delete(':workspaceId/remove-image')
  @ApiOperation({ summary: 'Remove Workspace image' })
  @ApiResponse({
    status: 200,
    description: 'Workspace logo removed successfully.',
  })
  async removeWorkspaceImage(
    @Param('workspaceId') workspaceId: string,
    @Req() req: { user: { id: string } },
  ) {
    await this.workspaceService.ensureWorkspaceAdminAccess(
      workspaceId,
      req.user.id,
    );

    // Remove logo from DB and filesystem
    await this.workspaceService.removeWorkspaceImage(workspaceId);

    return { message: 'Workspace image removed successfully.' };
  }

  @Get('settings')
  @ApiOperation({
    summary: 'Get workspace settings',
    description: 'Retrieves the settings for the specified workspace.',
  })
  @ApiHeader({
    name: 'x-tenant-id',
    description: 'Workspace Slug Only',
    required: true,
    example: 'workspace-123',
  })
  @ApiResponse({
    status: 200,
    description: 'Workspace settings retrieved successfully.',
  })
  @ContextualRoles({
    roles: ['ORG_ADMIN', 'WORKSPACE_ADMIN', 'WORKSPACE_MEMBER'],
  })
  async getWorkspaceSettings(@Headers('x-tenant-id') tenantId: string) {
    if (!tenantId) {
      throw new HttpException(
        'Workspace not found in request.',
        HttpStatus.BAD_REQUEST,
      );
    }
    return this.workspaceService.getWorkspaceSettings(tenantId);
  }

  /**
   * PRD Section 3.3: Create workspace under organization
   * Only ORG_ADMIN can create workspaces, creator becomes WORKSPACE_ADMIN
   */
  @Post()
  @ApiOperation({
    summary: "Create a new workspace under user's organization",
    description:
      'Creates workspace under organization where user is ORG_ADMIN. Creator becomes WORKSPACE_ADMIN.',
  })
  @ApiResponse({ status: 201, description: 'Workspace created successfully.' })
  @ContextualRoles({ roles: ['ORG_ADMIN', 'WORKSPACE_ADMIN'] })
  createWorkspace(
    @Body() dto: CreateWorkspaceDto,
    @Req() req: { user: { id: string } },
  ) {
    return this.workspaceService.createWorkspace(
      dto.name,
      dto.description || '',
      dto.sector || '',
      req.user.id,
    );
  }

  /**
   * PRD Section 3.4: Invite members to workspace
   * WORKSPACE_ADMIN can invite users by email to join workspace
   * System generates invitation token and sends email
   */
  @Post('invite')
  @ApiHeader({
    name: 'x-tenant-id',
    description: 'Workspace Slug Only',
    required: true,
    example: 'workspace-123',
  })
  @ApiOperation({
    summary: 'Invite user to workspace by email',
    description:
      'WORKSPACE_ADMIN can invite users by email. If user exists in system, they are added directly. If user does not exist, an invitation email is sent with signup link.',
  })
  @ApiResponse({
    status: 201,
    description: 'User added to workspace or invitation sent successfully.',
    schema: {
      type: 'object',
      properties: {
        success: { type: 'boolean', example: true },
        message: {
          type: 'string',
          example: 'User added to workspace successfully',
        },
        userAdded: { type: 'boolean', example: true },
        workspaceRole: {
          type: 'object',
          description: 'Workspace role details',
        },
        invitation: {
          type: 'object',
          description: 'Invitation details (if invitation was sent)',
        },
      },
    },
  })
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
      throw new HttpException(
        'Workspace not found in request.',
        HttpStatus.BAD_REQUEST,
      );
    }
    return this.workspaceService.addUser(workspaceId, req.user.id, dto);
  }

  /**
   * List workspace members
   * Accessible to workspace members and admins
   */
  @Get(':workspaceId/members')
  @ApiOperation({
    summary: 'List workspace members',
    description:
      'Returns list of users in the workspace with role and joinedAt.',
  })
  @ApiResponse({
    status: 200,
    description: 'Workspace members list',
    schema: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          email: { type: 'string' },
          role: { type: 'string' },
          joinedAt: { type: 'string', format: 'date-time' },
        },
      },
    },
  })
  // @ContextualRoles({ roles: ['WORKSPACE_ADMIN','WORKSPACE_MEMBER','WORKSPACE_VIEWER','ORG_ADMIN'] })
  getMembers(@Param('workspaceId', ParseUuidPipe) workspaceId: string) {
    return this.workspaceService.getWorkspaceMembers(workspaceId);
  }

  @Patch(':workspaceId')
  @ApiOperation({
    summary: "Update the workspace under user's organization",
    description:
      'Updates workspace under organization where user is ORG_ADMIN or WORKSPACE_ADMIN',
  })
  @ApiResponse({ status: 200, description: 'Workspace updated successfully.' })
  @ContextualRoles({ roles: ['ORG_ADMIN', 'WORKSPACE_ADMIN'] })
  updateWorkspace(
    @Param('workspaceId') workspaceId: string,
    @Body() dto: UpdateWorkspaceDto,
    @Req() req: { user: { id: string } },
  ) {
    return this.workspaceService.updateWorkspace(workspaceId, dto, req.user.id);
  }

  @Delete(':workspaceId')
  @ApiOperation({
    summary: 'Delete workspace',
  })
  @ApiResponse({
    status: 200,
    description: 'Workspace deleted successfully.',
  })
  @ContextualRoles({ roles: ['ORG_ADMIN', 'WORKSPACE_ADMIN'] })
  async deleteWorkspace(
    @Param('workspaceId') workspaceId: string,
    @Req() req: { user: { id: string } },
  ) {
    return this.workspaceService.deleteWorkspace(workspaceId, req.user.id);
  }

  /* update workspace setting*/
  @Put('settings')
  @ApiOperation({
    summary: 'Update workspace settings',
    description: 'Updates the settings for the specified workspace.',
  })
  @ApiHeader({
    name: 'x-tenant-id',
    description: 'Workspace Slug Only',
    required: true,
    example: 'user-123',
  })
  @ApiResponse({
    status: 200,
    description: 'Workspace settings updated successfully.',
  })
  @ApiResponse({
    status: 400,
    description: 'Bad request - Invalid data provided.',
  })
  @ApiResponse({
    status: 404,
    description: 'Workspace settings not found.',
  })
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
  @ApiOperation({
    summary: 'Remove user from workspace',
    description:
      'WORKSPACE_ADMIN can remove users from workspace. Cannot remove self or other workspace admins.',
  })
  @ApiResponse({
    status: 200,
    description: 'User removed from workspace successfully.',
    schema: {
      type: 'object',
      properties: {
        success: { type: 'boolean', example: true },
        message: {
          type: 'string',
          example: 'User removed from workspace successfully',
        },
      },
    },
  })
  @ApiResponse({
    status: 400,
    description: 'Bad request - invalid permissions or user not found.',
  })
  @ContextualRoles({ roles: ['WORKSPACE_ADMIN', 'ORG_ADMIN'] })
  removeUser(
    @Param('workspaceId', ParseUuidPipe) workspaceId: string,
    @Body() dto: RemoveUserDto,
    @Req() req: { user: { id: string } },
  ) {
    return this.workspaceService.removeUser(workspaceId, req.user.id, dto);
  }

  @Post('/settings/systemPrompt')
  @ApiOperation({ summary: 'Set system prompt for workspace' })
  @ApiResponse({ status: 200, description: 'System Prompt set.' })
  @ApiHeader({
    name: 'x-tenant-id',
    description: 'Workspace/Organization Slug',
    required: true,
    example: 'user-123',
  })
  setSystemPrompt(
    @Req()
    req: {
      user: { id: string };
      workspace: { id: string };
    },
    @Body() dto: SetSystemPromptDto,
  ) {
    return this.workspaceService.setSystemPrompt(
      req.workspace.id,
      dto.systemPrompt,
    );
  }
}

function UseGuards(...guards: any[]): any {
  return applyDecorators(NestUseGuards(...guards));
}
