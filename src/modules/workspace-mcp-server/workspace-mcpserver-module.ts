import { Module } from '@nestjs/common';
import { PrismaModule } from '@prisma/prisma.module';
import { WorkspaceMcpServerService } from './workspace-mcpserver-service';

@Module({
  imports: [PrismaModule],
  providers: [WorkspaceMcpServerService],
  exports: [WorkspaceMcpServerService],
})
export class WorkspaceMcpServerModule {}
