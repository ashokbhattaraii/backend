import { Module } from '@nestjs/common';
import { OrganizationApiKeyService } from './organization-api-key.service';
import { OrganizationApiKeyController } from './organization-api-key.controller';
import { PrismaModule } from '../../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [OrganizationApiKeyController],
  providers: [OrganizationApiKeyService],
  exports: [OrganizationApiKeyService],
})
export class OrganizationApiKeyModule {}
