import { Module } from '@nestjs/common';
import { WorkspaceService } from '@modules/workspace/workspace.service';
import { WorkspaceController } from '@modules/workspace/workspace.controller';
import { PrismaModule } from '@prisma/prisma.module';
import { InvitationModule } from '@modules/invitation/invitation.module';
import { EmbeddingModule } from '@modules/embedding/embedding.module';

@Module({
  imports: [PrismaModule, InvitationModule, EmbeddingModule],
  providers: [WorkspaceService],
  controllers: [WorkspaceController],
  exports: [WorkspaceService],
})
export class WorkspaceModule {}
