import { Controller, Post, Body, Req, Get, Put } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiHeader } from '@nestjs/swagger';

import { WorkspaceService } from './workspace.service';
import {
  AddUserDto,
  SetModelDto,
  SetSystemPromptDto,
  CreateWorkspaceDto,
} from './dto';
import { RolesGuard } from '../../common/guards/role.guard';
import { applyDecorators, UseGuards as NestUseGuards } from '@nestjs/common';

@ApiTags('Workspace')
@Controller('workspaces')
@UseGuards(RolesGuard)
export class WorkspaceController {
  constructor(private readonly workspaceService: WorkspaceService) {}

  @Get('current')
  @ApiOperation({ summary: 'Get current workspace details' })
  @ApiResponse({ status: 200, description: 'Current workspace details.' })
  @ApiHeader({
    name: 'x-tenant-id',
    description: 'Workspace/Organization Slug',
    required: true,
    example: 'user-123',
  })
  getCurrentWorkspace(
    @Req() req: { workspace: Record<string, any> },
  ): Record<string, any> {
    return req.workspace;
  }

  @Get('settings')
  @ApiOperation({ summary: 'Get current org settings' })
  @ApiResponse({ status: 200, description: 'Current org settings.' })
  @ApiHeader({
    name: 'x-tenant-id',
    description: 'Workspace/Organization Slug',
    required: true,
    example: 'user-123',
  })
  getCurrentOrgSettings(
    @Req() req: { workspace: Record<string, any> },
  ): Record<string, any> {
    return this.workspaceService.getOrgSetting(req.workspace.id);
  }

  @Get('my-workspaces')
  @ApiOperation({ summary: 'List all workspaces for current user' })
  @ApiResponse({ status: 200, description: 'Demo and org workspaces.' })
  async getMyWorkspaces(@Req() req: { user: { id: string } }) {
    return this.workspaceService.getUserWorkspaces(req.user.id);
  }

  @Post()
  @ApiOperation({ summary: 'Create a new org workspace' })
  @ApiResponse({ status: 201, description: 'Org workspace created.' })
  createWorkspace(@Body() dto: CreateWorkspaceDto, @Req() req: { user: { id: string } }) {
    return this.workspaceService.createWorkspace(dto.name, dto.description, req.user.id);
  }

   @Post('admin')
  @ApiOperation({ summary: 'Create a new org workspace' })
   @ApiHeader({
    name: 'x-tenant-id',
    description: 'Workspace/Organization Slug',
    required: true,
  })
  @ApiResponse({ status: 201, description: 'Org workspace created.' })
  createWorkspaceByAdmin(@Body() dto: CreateWorkspaceDto, @Req() req: { user: { id: string },orgId: string }) {
    return this.workspaceService.createWorkspaceAdmin(dto.name, dto.description, req.user.id, req.orgId);
  }

  @Get('members')
  @ApiHeader({
    name: 'x-tenant-id',
    description: 'Workspace/Organization Slug',
    required: true,
  })
  async getOrgMembers(@Req() req: { workspace: { id: string } }) {
    return this.workspaceService.getOrgMembers(req.workspace.id);
  }

  @Post('/users')
  @ApiResponse({ status: 201, description: 'User invited.' })
  @ApiHeader({
    name: 'x-tenant-id',
    description: 'Workspace/Organization Slug',
    required: true,
    example: 'user-123',
  })
  addUser(
    @Body() dto: AddUserDto,
    @Req()
    req: {
      user: { id: string };
      workspace: { id: string };
    },
  ) {
    return this.workspaceService.addUser(req.workspace.id, req.user.id, dto);
  }

  @Put('/settings')
  @ApiOperation({ summary: 'Set embedding and llm model for workspace' })
  @ApiResponse({ status: 200, description: 'Embedding and LLM model set.' })
  @ApiHeader({
    name: 'x-tenant-id',
    description: 'Workspace/Organization Slug',
    required: true,
    example: 'user-123',
  })
  setEmbeddingModel(
    @Req()
    req: {
      user: { id: string };
      workspace: { id: string };
    },
    @Body() dto: SetModelDto,
  ) {
    return this.workspaceService.setModel(
      req.workspace.id,
      dto.embeddingModel,
      dto.llmModel,
      dto.temperature,
    );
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

function UseGuards(...guards: any[]) {
  return applyDecorators(NestUseGuards(...guards));
}
