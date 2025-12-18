import { Module } from '@nestjs/common';
import { WorkspaceApiKeyService } from './workspace-api-key.service';
import { WorkspaceApiKeyController } from './workspace-api-key.controller';
import { PrismaModule } from '@prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [WorkspaceApiKeyController],
  providers: [WorkspaceApiKeyService],
  exports: [WorkspaceApiKeyService],
})
export class WorkspaceApiKeyModule {}
