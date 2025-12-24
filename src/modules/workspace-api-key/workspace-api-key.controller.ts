import { Body, Controller, Delete, Get, Headers, Param, Post, Req } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CreateApiKeyDto } from './dto';
import { ApiCreateApiKey, ApiDeleteApiKey, ApiGetApiKeys } from './workspace-api-key.docs';
import { WorkspaceApiKeyService } from './workspace-api-key.service';

@ApiTags('Organization API Key')
@Controller('organization-api-key')
export class WorkspaceApiKeyController {
  constructor(private readonly apiKeyService: WorkspaceApiKeyService) {}

  @Post('create')
  @ApiCreateApiKey()
  async createApiKey(
    @Headers('x-tenant-id') tenantId: string,
    @Body() dto: CreateApiKeyDto,
    @Req() req: { user: { id: string } },
  ) {
    return this.apiKeyService.createApiKey({
      ...dto,
      slug: tenantId,
      createdBy: req.user.id,
    });
  }

  @Get()
  @ApiGetApiKeys()
  async getApiKeys(@Headers('x-tenant-id') tenantId: string) {
    return this.apiKeyService.getApiKeys(tenantId);
  }

  @Delete(':id')
  @ApiDeleteApiKey()
  async deleteApiKey(@Param('id') id: string, @Headers('x-tenant-id') tenantId: string) {
    return this.apiKeyService.deleteApiKey(id, tenantId);
  }
}
