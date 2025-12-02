import { Module } from '@nestjs/common';
import { InvitationController } from './invitation.controller';
import { InvitationService } from './invitation.service';
import { PrismaModule } from '../../prisma/prisma.module';
import { EmailModule } from '../../services/email/email.module';
import { InvitationCreatedListener } from './listeners/invitation-created.listener';

@Module({
  imports: [PrismaModule, EmailModule],
  controllers: [InvitationController],
  providers: [InvitationService, InvitationCreatedListener],
  exports: [InvitationService],
})
export class InvitationModule {}
