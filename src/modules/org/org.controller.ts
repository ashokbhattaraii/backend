import {
  Controller,
  Post,
  Body,
  Req,
  Get,
  Param,
  Headers,
  UseGuards,
  Delete,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiHeader } from '@nestjs/swagger';
import { OrgService } from './org.service';
import { RolesGuard } from 'src/common/guards/role.guard';
import { CreateOrgDto } from './dto';

@ApiTags('Organization')
@Controller('organizations')
@UseGuards(RolesGuard)
export class OrgController {
  constructor(private readonly orgService: OrgService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new organization' })
  @ApiHeader({
    name: 'x-tenant-id',
    description: 'Workspace/Organization Slug',
    required: true,
    example: 'user-123',
  })
  @ApiResponse({ status: 201, description: 'Organization created.' })
  createOrganization(
    @Body() dto: CreateOrgDto,
    @Req() req: { user: { id: string } },
    @Headers('x-tenant-id') tenantId: string,
  ): Record<string, any> {
    return this.orgService.createOrganization(dto.name, tenantId, req.user.id);
  }

  @Get()
  @ApiOperation({ summary: 'List organizations' })
  @ApiHeader({
    name: 'x-tenant-id',
    description: 'Workspace/Organization Slug',
    required: true,
    example: 'user-123',
  })
  @ApiResponse({ status: 200, description: 'List of organizations.' })
  async listOrganizations(@Req() req: { user: { id: string } }) {
    return this.orgService.listOrganizations(req.user.id);
  }

  @Get(':id/workspaces')
  @ApiOperation({ summary: 'List workspaces of a specific organization' })
  @ApiResponse({ status: 200, description: 'List of workspaces.' })
  async listOrganizationWorkspaces(
    @Param('id') orgId: string,
    @Req() req: { user: { id: string } },
  ) {
    return this.orgService.listOrganizationWorkspaces(req.user.id, orgId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get organization by ID' })
  @ApiResponse({ status: 200, description: 'Organization details.' })
  getOrganizationById(
    @Req() req: { user: { id: string } },
    @Param('id') id: string,
  ) {
    return this.orgService.getOrganizationById(req.user.id, id);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete organization' })
  @ApiHeader({
    name: 'x-tenant-id',
    description: 'Workspace/Organization Slug',
    required: true,
    example: 'workspace-123',
  })
  @ApiResponse({ status: 200, description: 'Organization deleted.' })
  async deleteOrganization(
    @Param('id') id: string,
    @Req() req: { user: { id: string } },
  ) {
    return this.orgService.deleteOrganization(id, req.user.id);
  }

  @Get(':orgId/owner')
  @ApiOperation({ summary: 'Check organization ownership' })
  @ApiResponse({ status: 200, description: 'Ownership status true/false.' })
  checkOwnership(
    @Param('id') orgId: string,
    @Req() req: { user: { id: string } },
  ) {
    return this.orgService.checkOwnership(req.user.id, orgId);
  }
}
