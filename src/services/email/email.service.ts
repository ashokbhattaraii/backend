import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import { InvitationEmailData, EmailTemplate } from './email.interface';
import { loadEmailTemplate } from './email.utils';

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private transporter: nodemailer.Transporter<nodemailer.SentMessageInfo>;

  constructor(private configService: ConfigService) {
    this.createTransporter();
  }

  private createTransporter() {
    const emailConfig = {
      service: this.configService.get<string>('EMAIL_SERVICE') ?? 'gmail',
      auth: {
        user: this.configService.get<string>('EMAIL_USER') ?? '',
        pass: this.configService.get<string>('EMAIL_PASS') ?? '',
      },
    };

    this.transporter = nodemailer.createTransport(emailConfig);

    // Verify the transporter configuration
    this.transporter.verify((error) => {
      if (error) {
        this.logger.error('Email transporter configuration error:', error);
      } else {
        this.logger.log('Email Server is ready to take our messages');
      }
    });
  }

  /**
   * Send invitation email to user
   */
  async sendInvitationEmail(data: InvitationEmailData): Promise<boolean> {
    try {
      const template = this.getInvitationEmailTemplate(data);

      const mailOptions = {
        from: `${this.configService.get<string>('EMAIL_FROM_NAME') ?? 'Your Company'} <${this.configService.get<string>('EMAIL_FROM')}>`,
        to: data.email,
        subject: template.subject,
        html: template.html,
        text: template.text,
      };

      const result = await this.transporter.sendMail(mailOptions);
      this.logger.log(
        `Invitation email sent successfully to ${data.email}. MessageId: ${result.messageId}`,
      );
      return true;
    } catch (error) {
      this.logger.error(
        `Failed to send invitation email to ${data.email}:`,
        error,
      );
      return false;
    }
  }
  private getInvitationEmailTemplate(data: InvitationEmailData): EmailTemplate {
    const frontendUrl =
      this.configService.get<string>('FRONTEND_URL') ?? 'http://localhost:3000';
    const invitationUrl = `${frontendUrl}/accept-invitation?token=${data.token}`;
    const workspaceText = data.workspaceName
      ? ` to join the "${data.workspaceName}" workspace`
      : '';

    const html = loadEmailTemplate('invitation', {
      inviterName: data.inviterName,
      organizationName: data.organizationName,
      workspaceText,
      invitationUrl,
      message: data.message || '',
      email: data.email,
      companyName: this.configService.get<string>(
        'EMAIL_FROM_NAME',
        'Your Company',
      ),
      expiresAt: new Date(data.expiresAt).toLocaleDateString(),
      year: new Date().getFullYear().toString(),
    });

    const subject = `Invitation to join ${data.organizationName}${workspaceText}`;

    const text = `
    You're Invited to ${data.organizationName}!
      
    Hello!
      
    You've been invited by ${data.inviterName} to join ${data.organizationName}${workspaceText}.
    ${data.message ? `\n\nPersonal message: "${data.message}"` : ''}
     To accept your invitation, visit the following link:
     ${invitationUrl}
    Important: This invitation will expire on ${new Date(
      data.expiresAt,
    ).toLocaleDateString()}.
      
      If you have any questions, please contact ${
        data.inviterName
      } or your organization administrator.
      
      This invitation was sent to ${
        data.email
      }. If you believe you received this email in error, please ignore it.
    `;

    return { subject, html, text };
  }
}
