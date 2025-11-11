import {
  Body,
  Controller,
  Get,
  Headers,
  HttpException,
  HttpStatus,
  Param,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { WorkspaceSettingsService } from './workspace-settings.service';
import { ContextualRolesGuard } from 'src/common/guards/contextual-roles.guard';
import { UpdateWorkspaceSettingsDto } from './dto';
import { ContextualRoles } from 'src/common/decorators/role.decorator';

@ApiTags('Workspace Settings')
@Controller('workspace-settings')
@UseGuards(ContextualRolesGuard)
export class WorkspaceSettingsController {
  constructor(
    private readonly workspaceSettingsService: WorkspaceSettingsService,
  ) {}

  @Get()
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
  @ContextualRoles({ roles: ['ORG_ADMIN', 'WORKSPACE_ADMIN'] })
  async getWorkspaceSettings(@Headers('x-tenant-id') tenantId: string) {
    if (!tenantId) {
      throw new HttpException(
        'Workspace not found in request.',
        HttpStatus.BAD_REQUEST,
      );
    }
    return this.workspaceSettingsService.getWorkspaceSettings(tenantId);
  }

  @Put()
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
    return this.workspaceSettingsService.updateWorkspaceSettings(
      tenantId,
      data,
    );
  }
}
