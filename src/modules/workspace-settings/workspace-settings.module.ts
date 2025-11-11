import { Module } from '@nestjs/common';
import { PrismaModule } from 'src/prisma/prisma.module';
import { WorkspaceSettingsService } from './workspace-settings.service';
import { WorkspaceSettingsController } from './workspace-settings.controller';

@Module({
  imports: [PrismaModule],
  providers: [WorkspaceSettingsService],
  controllers: [WorkspaceSettingsController],
  exports: [WorkspaceSettingsService],
})
export class WorkspaceSettingsModule {}
