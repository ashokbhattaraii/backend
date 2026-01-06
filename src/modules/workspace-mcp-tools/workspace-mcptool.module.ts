import { Module } from '@nestjs/common';
import { PrismaModule } from '@prisma/prisma.module';
import { WorkspaceMcpToolService } from './workspace-mcptool-service';

@Module({
  imports: [PrismaModule],
  providers: [WorkspaceMcpToolService],
  exports: [WorkspaceMcpToolService],
})
export class WorkspaceMcpToolModule {}
