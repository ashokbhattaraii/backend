import { Controller, Post, Body, Req, Get, Put } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiHeader } from '@nestjs/swagger';

import { OrgService } from './org.service';
import {
  CreateOrgDto,
  AddUserDto,
  SetModelDto,
  SetSystemPromptDto,
} from './dto';
import { RolesGuard } from '../../common/guards/role.guard';
import { applyDecorators, UseGuards as NestUseGuards } from '@nestjs/common';

@ApiTags('Organization')
@Controller('orgs')
@UseGuards(RolesGuard)
export class OrgController {
  constructor(private readonly orgService: OrgService) {}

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
    @Req() req: { organization: Record<string, any> },
  ): Record<string, any> {
    return req.organization;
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
    @Req() req: { organization: Record<string, any> },
  ): Record<string, any> {
    return this.orgService.getOrgSetting(req.organization.id);
  }

  @Get('my-workspaces')
  @ApiOperation({ summary: 'List all workspaces for current user' })
  @ApiResponse({ status: 200, description: 'Personal and org workspaces.' })
  async getMyWorkspaces(@Req() req: { user: { id: string } }) {
    return this.orgService.getUserWorkspaces(req.user.id);
  }

  @Post()
  @ApiOperation({ summary: 'Create a new org workspace' })
  @ApiResponse({ status: 201, description: 'Org workspace created.' })
  createOrg(@Body() dto: CreateOrgDto, @Req() req: { user: { id: string } }) {
    return this.orgService.createOrg(dto.name, dto.description, req.user.id);
  }

  @Get('members')
  @ApiHeader({
    name: 'x-tenant-id',
    description: 'Workspace/Organization Slug',
    required: true,
  })
  async getOrgMembers(@Req() req: { organization: { id: string } }) {
    return this.orgService.getOrgMembers(req.organization.id);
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
      organization: { id: string };
    },
  ) {
    return this.orgService.addUser(req.organization.id, req.user.id, dto);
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
      organization: { id: string };
    },
    @Body() dto: SetModelDto,
  ) {
    return this.orgService.setModel(
      req.organization.id,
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
      organization: { id: string };
    },
    @Body() dto: SetSystemPromptDto,
  ) {
    return this.orgService.setSystemPrompt(
      req.organization.id,
      dto.systemPrompt,
    );
  }
}

function UseGuards(...guards: any[]) {
  return applyDecorators(NestUseGuards(...guards));
}
