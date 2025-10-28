import {
  Controller,
  Post,
  Get,
  Delete,
  Body,
  Req,
  Param,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { OrgService } from './org.service';
import { CreateOrganizationDto } from './dto';
import { RolesGuard } from '../../common/guards/role.guard';
import { UseGuards } from '@nestjs/common';

@ApiTags('Organization')
@Controller('organizations')
@UseGuards(RolesGuard)
export class OrgController {
  constructor(private readonly orgService: OrgService) {}

  @Post()
  @ApiOperation({
    summary: 'Create a new organization',
    description: 'Creates organization and assigns creator as ORG_ADMIN.',
  })
  @ApiResponse({
    status: 201,
    description: 'Organization created successfully.',
  })
  async createOrganization(
    @Body() dto: CreateOrganizationDto,
    @Req() req: { user: { id: string } },
  ) {
    return this.orgService.createOrganization(dto.name, '', req.user.id);
  }

  @Get()
  @ApiOperation({
    summary: 'List all organizations for current user',
  })
  @ApiResponse({ status: 200, description: 'User organizations.' })
  async listOrganizations(@Req() req: { user: { id: string } }) {
    return this.orgService.listOrganizations(req.user.id);
  }

  @Get(':orgId')
  @ApiOperation({
    summary: 'Get organization by ID',
  })
  @ApiResponse({ status: 200, description: 'Organization details.' })
  async getOrganization(
    @Param('orgId') orgId: string,
    @Req() req: { user: { id: string } },
  ) {
    return this.orgService.getOrganizationById(req.user.id, orgId);
  }

  @Get(':orgId/workspaces')
  @ApiOperation({
    summary: 'List workspaces in organization',
  })
  @ApiResponse({ status: 200, description: 'Organization workspaces.' })
  async listWorkspaces(
    @Param('orgId') orgId: string,
    @Req() req: { user: { id: string } },
  ) {
    return this.orgService.listOrganizationWorkspaces(req.user.id, orgId);
  }

  // @Delete(':orgId')
  // @ApiOperation({
  //   summary: 'Delete organization',
  // })
  // @ApiResponse({
  //   status: 200,
  //   description: 'Organization deleted successfully.',
  // })
  // async deleteOrganization(
  //   @Param('orgId') orgId: string,
  //   @Req() req: { user: { id: string } },
  // ) {
  //   return this.orgService.deleteOrganization(orgId, req.user.id);
  // }
}
