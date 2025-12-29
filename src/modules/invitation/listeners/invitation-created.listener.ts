import { OnEvent } from '@nestjs/event-emitter';
import { InvitationCreatedEvent } from '../events/invitation-created.event';
import type { InvitationWithRelations } from '../invitation.interface';
import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { EmailService } from 'src/services/email/email.service';

@Injectable()
export class InvitationCreatedListener {
  constructor(
    private prisma: PrismaService,
    private emailService: EmailService,
  ) {}

  @OnEvent('invitation.created', { async: true })
  async handleInvitationCreated(event: InvitationCreatedEvent) {
    const invitation: InvitationWithRelations = event.invitation;

    try {
      // Fetch inviter details
      const inviterDetails = await this.prisma.$queryRawUnsafe<
        { full_name: string; email: string }[]
      >(
        `SELECT raw_user_meta_data->>'full_name' AS full_name, email FROM auth.users WHERE id = $1::uuid`,
        invitation.invitedBy,
      );

      const inviterName = inviterDetails[0]?.full_name || 'Team Admin';

      // Prepare email payload
      const emailPayload = {
        email: invitation.email,
        token: invitation.token,
        organizationName: invitation.organization?.name ?? '',
        workspaceName: invitation.workspace?.name,
        role: String(invitation.role),
        inviterName,
        message: invitation.message ?? undefined,
        expiresAt: invitation.expiresAt,
      };

      // Send email
      const emailSent = await this.emailService.sendInvitationEmail(emailPayload);

      if (!emailSent) {
        console.warn(`Failed to send invitation email to ${invitation.email}`);
      }
    } catch (error) {
      console.error('Error processing invitation.created listener:', error);
    }
  }
}
