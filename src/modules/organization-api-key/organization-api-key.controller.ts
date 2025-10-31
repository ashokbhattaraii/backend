import {
  Controller,
  Post,
  Body,
  Headers,
  Req,
  Delete,
  Param,
  Get,
} from '@nestjs/common';
import { OrganizationApiKeyService } from './organization-api-key.service';
import { CreateApiKeyDto } from './dto';
import { ApiTags, ApiOperation, ApiHeader, ApiResponse } from '@nestjs/swagger';

@ApiTags('Organization API Key')
@Controller('organization-api-key')
export class OrganizationApiKeyController {
  constructor(private readonly apiKeyService: OrganizationApiKeyService) {}

  @Post('create')
  @ApiOperation({ summary: 'Create a new API key for an organization' })
  @ApiResponse({ status: 201, description: 'API key successfully created.' })
  @ApiHeader({
    name: 'x-tenant-id',
    description: 'Workspace Slug Only',
    required: true,
    example: 'user-123',
  })
  async createApiKey(
    @Headers('x-tenant-id') tenantId: string,
    @Body() dto: CreateApiKeyDto,
    @Req() req: { user: { id: string } },
  ) {
    console.log({ tenantId });
    return this.apiKeyService.createApiKey({
      ...dto,
      slug: tenantId,
      createdBy: req.user.id,
    });
  }

  @Get()
  @ApiOperation({ summary: 'Get all API keys for an organization' })
  @ApiResponse({ status: 200, description: 'API keys successfully retrieved.' })
  @ApiHeader({
    name: 'x-tenant-id',
    description: 'Workspace Slug Only',
    required: true,
    example: 'tenant-123',
  })
  async getApiKeys(@Headers('x-tenant-id') tenantId: string) {
    return this.apiKeyService.getApiKeys(tenantId);
  }

  @Delete(':id')
  @ApiHeader({
    name: 'x-tenant-id',
    description: 'Workspace Slug Only',
    required: true,
    example: 'user-123',
  })
  @ApiOperation({ summary: 'Delete an API key by id' })
  @ApiResponse({ status: 200, description: 'API key successfully deleted.' })
  async deleteApiKey(
    @Param('id') id: string,
    @Headers('x-tenant-id') tenantId: string,
  ) {
    return this.apiKeyService.deleteApiKey(id, tenantId);
  }
}
