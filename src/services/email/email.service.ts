import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import { InvitationEmailData, EmailTemplate } from './email.interface';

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

  /**
   * Get invitation email template
   */
  private getInvitationEmailTemplate(data: InvitationEmailData): EmailTemplate {
    const frontendUrl =
      this.configService.get<string>('FRONTEND_URL') ?? 'http://localhost:3000';
    const invitationUrl = `${frontendUrl}/accept-invitation?token=${data.token}`;

    const workspaceText = data.workspaceName
      ? ` to join the "${data.workspaceName}" workspace`
      : '';

    const subject = `Invitation to join ${data.organizationName}${workspaceText}`;

    const html = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Organization Invitation</title>
          <style>
            body {
              font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
              line-height: 1.6;
              color: #333;
              max-width: 600px;
              margin: 0 auto;
              padding: 20px;
              background-color: #f4f4f4;
            }
            .container {
              background: white;
              padding: 30px;
              border-radius: 10px;
              box-shadow: 0 0 20px rgba(0,0,0,0.1);
            }
            .header {
              text-align: center;
              margin-bottom: 30px;
            }
            .logo {
              font-size: 28px;
              font-weight: bold;
              color: #4f46e5;
              margin-bottom: 10px;
            }
            .title {
              font-size: 24px;
              color: #1f2937;
              margin-bottom: 20px;
            }
            .content {
              margin-bottom: 30px;
            }
            .highlight {
              background-color: #f3f4f6;
              padding: 15px;
              border-radius: 8px;
              border-left: 4px solid #4f46e5;
              margin: 20px 0;
            }
            .button {
              display: inline-block;
              background-color: #4f46e5;
              color: white;
              padding: 12px 30px;
              text-decoration: none;
              border-radius: 8px;
              font-weight: 600;
              text-align: center;
              margin: 20px 0;
            }
            .button:hover {
              background-color: #4338ca;
            }
            .footer {
              margin-top: 30px;
              padding-top: 20px;
              border-top: 1px solid #e5e7eb;
              text-align: center;
              color: #6b7280;
              font-size: 14px;
            }
            .expiry {
              color: #ef4444;
              font-weight: 600;
            }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <div class="logo">${this.configService.get(
                'EMAIL_FROM_NAME',
                'Your Company',
              )}</div>
              <h1 class="title">You're Invited!</h1>
            </div>
            
            <div class="content">
              <p>Hello!</p>
              
              <p>You've been invited by <strong>${
                data.inviterName
              }</strong> to join <strong>${
                data.organizationName
              }</strong>${workspaceText}.</p>
              
              ${
                data.message
                  ? `
                <div class="highlight">
                  <strong>Personal message from ${data.inviterName}:</strong><br>
                  "${data.message}"
                </div>
              `
                  : ''
              }
              
              <p>Click the button below to accept your invitation:</p>
              
              <div style="text-align: center;">
                <a href="${invitationUrl}" class="button">Accept Invitation</a>
              </div>
              
              <p>Or copy and paste this link into your browser:</p>
              <p style="word-break: break-all; background-color: #f9fafb; padding: 10px; border-radius: 4px; font-family: monospace;">${invitationUrl}</p>
              
              <div class="highlight">
                <p><strong>Important:</strong> This invitation will expire on <span class="expiry">${new Date(
                  data.expiresAt,
                ).toLocaleDateString()}</span>.</p>
              </div>
              
              <p>If you have any questions, please don't hesitate to reach out to ${
                data.inviterName
              } or your organization administrator.</p>
            </div>
            
            <div class="footer">
              <p>This invitation was sent to ${
                data.email
              }. If you believe you received this email in error, please ignore it.</p>
              <p>&copy; ${new Date().getFullYear()} ${this.configService.get(
                'EMAIL_FROM_NAME',
                'Your Company',
              )}. All rights reserved.</p>
            </div>
          </div>
        </body>
      </html>
    `;

    const text = `
      You're Invited to ${data.organizationName}!
      
      Hello!
      
      You've been invited by ${data.inviterName} to join ${
        data.organizationName
      }${workspaceText}.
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
