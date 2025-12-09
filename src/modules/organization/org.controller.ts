import { FastifyMultipartOptions } from '@fastify/multipart';
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { getOrgImagesDirPath } from 'src/common/utils/upload-path.util';
import { RolesGuard } from '../../common/guards/role.guard';
import { FastifyMultipartFile } from '../../common/types/multipart';
import {
  persistMultipartFile,
  requestMultipartFile,
  validateMultipartFile,
} from '../../common/utils/multipart-upload.util';
import {
  CreateOrganizationDto,
  UpdateOrganizationDto,
  UserRedirectionResponseDto,
} from './dto';
import { OrgService } from './org.service';

@ApiTags('Organization')
@Controller('organizations')
@UseGuards(RolesGuard)
export class OrgController {
  constructor(private readonly orgService: OrgService) {}

  private static readonly IMAGE_SIZE_LABEL = '10MB';
  private static readonly IMAGE_MIME_TYPES = [
    'image/png',
    'image/jpeg',
    'image/jpg',
    'image/webp',
    'image/svg+xml',
  ];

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
    return this.orgService.createOrganization(
      dto.name,
      '',
      req.user.id,
      dto.sector,
    );
  }

  @Get()
  @ApiOperation({
    summary: 'List all organizations for current user',
  })
  @ApiResponse({ status: 200, description: 'User organizations.' })
  async listOrganizations(@Req() req: { user: { id: string } }) {
    return this.orgService.listOrganizations(req.user.id);
  }

  @Post(':orgId/logo')
  @ApiOperation({
    summary: 'Upload organization logo (max 10MB)',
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
  async uploadOrganizationLogo(
    @Param('orgId') orgId: string,
    @Req()
    req: {
      user: { id: string };
      file: (
        options?: FastifyMultipartOptions,
      ) => Promise<FastifyMultipartFile | undefined>;
    },
  ) {
    await this.orgService.ensureOrgAdminAccess(orgId, req.user.id);
    await this.orgService.removeOrganizationLogo(orgId);

    // Request file
    const mpFile = await requestMultipartFile({
      fileRequestFn: req.file.bind(req),
    });

    // Validate file (presence and MIME type)
    const file = validateMultipartFile({
      file: mpFile,
      allowedMimeTypes: OrgController.IMAGE_MIME_TYPES,
      resourceLabel: 'organization logo',
    });

    // Save file to disk
    const { relativePath, filename } = await persistMultipartFile({
      file,
      destinationDir: getOrgImagesDirPath(orgId),
      sizeLimitLabel: OrgController.IMAGE_SIZE_LABEL,
      cleanupEmptyDirOnFailure: true,
    });

    // Persist the uploaded logo path to the organization's database record
    await this.orgService.updateOrganization(
      orgId,
      { url: relativePath },
      req.user.id,
    );

    return {
      message: 'Organization logo uploaded successfully.',
      url: relativePath,
      filename,
    };
  }

  @Delete(':orgId/remove-logo')
  @ApiOperation({ summary: 'Remove organization logo' })
  @ApiResponse({
    status: 200,
    description: 'Organization logo removed successfully.',
  })
  async removeOrganizationLogo(
    @Param('orgId') orgId: string,
    @Req() req: { user: { id: string } },
  ) {
    // Ensure the requester is an org admin/owner
    await this.orgService.ensureOrgAdminAccess(orgId, req.user.id);

    // Remove logo from DB and filesystem
    await this.orgService.removeOrganizationLogo(orgId);

    return { message: 'Organization logo removed successfully.' };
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

  @Patch(':orgId')
  @ApiOperation({ summary: 'Update organization details' })
  @ApiResponse({
    status: 200,
    description: 'Organization updated successfully.',
  })
  async updateOrganization(
    @Param('orgId') orgId: string,
    @Body() dto: UpdateOrganizationDto,
    @Req() req: { user: { id: string } },
  ) {
    return this.orgService.updateOrganization(orgId, dto, req.user.id);
  }

  @Delete(':orgId')
  @ApiOperation({
    summary: 'Delete organization',
  })
  @ApiResponse({
    status: 200,
    description: 'Organization deleted successfully.',
  })
  async deleteOrganization(
    @Param('orgId') orgId: string,
    @Req() req: { user: { id: string } },
  ) {
    return this.orgService.deleteOrganization(orgId, req.user.id);
  }

  @Get('context')
  @ApiOperation({
    summary: 'Get user redirection logic and state',
    description:
      'Determines where to redirect the user based on their organization status, role, and provides organization/workspace data.',
  })
  @ApiResponse({
    status: 200,
    description:
      'User redirection information with organization and workspace details.',
    type: UserRedirectionResponseDto,
  })
  async getUserRedirectionLogic(
    @Req() req: { user: { id: string; email: string } },
  ) {
    return this.orgService.getUserRedirectionLogic(req.user.id, req.user.email);
  }
}
