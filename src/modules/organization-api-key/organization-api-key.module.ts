import { Module } from '@nestjs/common';
import { OrganizationApiKeyService } from './organization-api-key.service';
import { OrganizationApiKeyController } from './organization-api-key.controller';
import { PrismaService } from '../../prisma/prisma.service';

@Module({
  imports: [],
  controllers: [OrganizationApiKeyController],
  providers: [OrganizationApiKeyService, PrismaService],
  exports: [OrganizationApiKeyService],
})
export class OrganizationApiKeyModule {}
