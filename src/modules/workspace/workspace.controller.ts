import {
  Controller,
  Post,
  Body,
  Req,
  Get,
  Param,
  Delete,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';

import { WorkspaceService } from './workspace.service';
import { CreateWorkspaceDto, AddUserDto, RemoveUserDto } from './dto';
import { RolesGuard } from '../../common/guards/role.guard';
import { ParseUuidPipe } from '../../common/pipes/parse-uuid.pipe';
import { applyDecorators, UseGuards as NestUseGuards } from '@nestjs/common';

@ApiTags('Workspace')
@Controller('workspaces')
@UseGuards(RolesGuard)
export class WorkspaceController {
  constructor(private readonly workspaceService: WorkspaceService) {}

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
  createWorkspace(
    @Body() dto: CreateWorkspaceDto,
    @Req() req: { user: { id: string } },
  ) {
    return this.workspaceService.createWorkspace(
      dto.name,
      dto.description || '',
      req.user.id,
    );
  }

  /**
   * PRD Section 3.4: Invite members to workspace
   * WORKSPACE_ADMIN can invite users by email to join workspace
   * System generates invitation token and sends email
   */
  @Post(':workspaceId/invite')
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
          description: 'Workspace role details (if user was added directly)',
        },
        invitation: {
          type: 'object',
          description: 'Invitation details (if invitation was sent)',
        },
      },
    },
  })
  inviteUser(
    @Param('workspaceId', ParseUuidPipe) workspaceId: string,
    @Body() dto: AddUserDto,
    @Req() req: { user: { id: string } },
  ) {
    return this.workspaceService.addUser(workspaceId, req.user.id, dto);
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
  removeUser(
    @Param('workspaceId', ParseUuidPipe) workspaceId: string,
    @Body() dto: RemoveUserDto,
    @Req() req: { user: { id: string } },
  ) {
    return this.workspaceService.removeUser(workspaceId, req.user.id, dto);
  }
}

function UseGuards(...guards: any[]): any {
  return applyDecorators(NestUseGuards(...guards));
}
