import { Module } from '@nestjs/common';
import { PrismaModule } from '@prisma/prisma.module';
import { WorkspaceMcpServerService } from './workspace-mcpserver-service';
import { WorkspaceMcpServerController } from './workspace-mcpserver-controller';

@Module({
  imports: [PrismaModule],
  providers: [WorkspaceMcpServerService],
  controllers: [WorkspaceMcpServerController],
  exports: [WorkspaceMcpServerService],
})
export class WorkspaceMcpServerModule {}
