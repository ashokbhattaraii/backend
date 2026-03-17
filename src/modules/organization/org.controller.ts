import { FastifyMultipartOptions } from '@fastify/multipart';
import { Body, Controller, Delete, Get, Param, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { getOrgImagesDirPath, getOnboardingFilesDirPath } from '@common/utils/upload-path.util';
import { RolesGuard } from '@common/guards/role.guard';
import { FastifyMultipartFile } from '@common/types/multipart';
import {
  persistMultipartFile,
  requestMultipartFile,
  validateMultipartFile,
} from '@common/utils/multipart-upload.util';
import {
  ClaimOrganizationDto,
  CreateOrganizationDto,
  GetOrganizationsByApiKeysDto,
  UpdateOrganizationDto,
} from './dto';
import { SaveOnboardingProgressDto } from './onboarding-progress.dto';
import { OrgService } from './org.service';
import {
  ApiClaimOrganization,
  ApiCreateOrganization,
  ApiDeleteOrganization,
  ApiGetOrganization,
  ApiGetOrganizationsBySector,
  ApiGetOrganizationsByApiKeys,
  ApiGetRedirectionLogic,
  ApiListOrganizations,
  ApiListWorkspaces,
  ApiRemoveOrgLogo,
  ApiUnclaimOrganization,
  ApiUpdateOrganization,
  ApiUploadOrgLogo,
} from './org.docs';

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
  @ApiCreateOrganization()
  async createOrganization(
    @Body() dto: CreateOrganizationDto,
    @Req() req: { user: { id: string } },
  ) {
    return this.orgService.createOrganization(dto.name, req.user.id, dto.sector);
  }

  @Get()
  @ApiListOrganizations()
  async listOrganizations(@Req() req: { user: { id: string } }) {
    return this.orgService.listOrganizations(req.user.id);
  }

  @Post(':orgId/logo')
  @ApiUploadOrgLogo()
  async uploadOrganizationLogo(
    @Param('orgId') orgId: string,
    @Req()
    req: {
      user: { id: string };
      file: (options?: FastifyMultipartOptions) => Promise<FastifyMultipartFile | undefined>;
    },
  ) {
    await this.orgService.ensureOrgAdminAccess(orgId, req.user.id);
    await this.orgService.removeOrganizationLogo(orgId);

    // Request file
    const mpFile = await requestMultipartFile({
      fileRequestFn: (opts?: FastifyMultipartOptions) => req.file(opts),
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
    await this.orgService.updateOrganization(orgId, { url: relativePath }, req.user.id);

    return {
      message: 'Organization logo uploaded successfully.',
      url: relativePath,
      filename,
    };
  }

  @Delete(':orgId/remove-logo')
  @ApiRemoveOrgLogo()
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
  @ApiGetOrganization()
  async getOrganization(@Param('orgId') orgId: string, @Req() req: { user: { id: string } }) {
    return this.orgService.getOrganizationById(req.user.id, orgId);
  }

  @Get(':orgId/workspaces')
  @ApiListWorkspaces()
  async listWorkspaces(@Param('orgId') orgId: string, @Req() req: { user: { id: string } }) {
    return this.orgService.listOrganizationWorkspaces(req.user.id, orgId);
  }

  @Patch(':orgId')
  @ApiUpdateOrganization()
  async updateOrganization(
    @Param('orgId') orgId: string,
    @Body() dto: UpdateOrganizationDto,
    @Req() req: { user: { id: string } },
  ) {
    return this.orgService.updateOrganization(orgId, dto, req.user.id);
  }

  @Delete(':orgId')
  @ApiDeleteOrganization()
  async deleteOrganization(@Param('orgId') orgId: string, @Req() req: { user: { id: string } }) {
    return this.orgService.deleteOrganization(orgId, req.user.id);
  }

  @Get('context')
  @ApiGetRedirectionLogic()
  async getUserRedirectionLogic(@Req() req: { user: { id: string; email: string } }) {
    return this.orgService.getUserRedirectionLogic(req.user.id, req.user.email);
  }

  @Get('sector/:sectorName')
  @ApiGetOrganizationsBySector()
  async getOrganizationsBySector(@Param('sectorName') sectorName: string) {
    return this.orgService.getOrganizationsBySector(sectorName);
  }

  @Post('by-api-keys')
  @ApiGetOrganizationsByApiKeys()
  async getOrganizationsByApiKeys(@Body() dto: GetOrganizationsByApiKeysDto) {
    return this.orgService.getOrganizationsByApiKeys(dto.apiKeys);
  }

  @Patch(':orgId/claim')
  @ApiClaimOrganization()
  async claimOrganization(@Param('orgId') orgId: string, @Body() dto: ClaimOrganizationDto) {
    return this.orgService.claimOrganization(orgId, dto.allowedDomains);
  }
  @Patch(':orgId/unclaim')
  @ApiUnclaimOrganization()
  async unClaimOrganization(@Param('orgId') orgId: string) {
    return this.orgService.unClaimOrganization(orgId);
  }

  // ---------------------
  // Onboarding Progress Endpoints
  // ---------------------

  @Post('onboarding/progress')
  async saveOnboardingProgress(
    @Req() req: { user: { id: string } },
    @Body() dto: SaveOnboardingProgressDto,
  ) {
    return this.orgService.saveOnboardingProgress(req.user.id, dto);
  }

  @Get('onboarding/progress')
  async getOnboardingProgress(@Req() req: { user: { id: string } }) {
    return this.orgService.getOnboardingProgress(req.user.id);
  }
  @Get('onboarding/kb-docs')
  async getOnboardingKBDocs() {
    return this.orgService.getOnboardingKBDocs();
  }

  @Delete('onboarding/progress')
  async clearOnboardingProgress(@Req() req: { user: { id: string } }) {
    return this.orgService.clearOnboardingProgress(req.user.id);
  }

  @Post('onboarding/finalize')
  async finalizeOnboarding(@Req() req: { user: { id: string; email: string } }) {
    return this.orgService.finalizeOnboarding(req.user.id, req.user.email);
  }
  @Post('onboarding/complete')
  async completeOnboarding(@Req() req: { user: { id: string } }) {
    return this.orgService.completeOnboarding(req.user.id);
  }

  @Post('onboarding/upload')
  async uploadOnboardingDocument(
    @Req()
    req: {
      user: { id: string };
      workspace?: { id?: string };
      file: (options?: FastifyMultipartOptions) => Promise<FastifyMultipartFile | undefined>;
    },
  ) {
    const userId = req.user.id;
    const workspaceId = req.workspace?.id;

    // Request file
    const mpFile = await requestMultipartFile({
      fileRequestFn: (opts?: FastifyMultipartOptions) => req.file(opts),
    });

    // Validate file (presence and MIME type)
    const file = validateMultipartFile({
      file: mpFile,
      allowedMimeTypes: ['application/pdf'],
      resourceLabel: 'PDF document',
    });

    // Save file to onboarding directory
    const destinationDir = getOnboardingFilesDirPath(userId);
    const { relativePath, originalName } = await persistMultipartFile({
      file,
      destinationDir,
      sizeLimitLabel: '10MB',
      cleanupEmptyDirOnFailure: true,
    });

    // Store document record via service (fileName, url, optional workspaceId)
    const doc = await this.orgService.createOnboardingDocument(
      originalName,
      relativePath,
      workspaceId!,
    );

    return {
      message: 'File uploaded successfully',
      filename: originalName,
      url: relativePath,
      document: doc,
    };
  }

  @Delete('onboarding/documents/:documentId')
  async deleteOnboardingDocument(@Param('documentId') documentId: string) {
    return this.orgService.deleteOnboardingDocument(documentId);
  }
}
