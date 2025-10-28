export interface EmailTemplate {
  subject: string;
  html: string;
  text: string;
}

export interface InvitationEmailData {
  email: string;
  token: string;
  organizationName: string;
  workspaceName?: string;
  role: string;
  inviterName: string;
  message?: string;
  expiresAt: Date;
}

export interface EmailConfig {
  service: string;
  auth: {
    user: string;
    pass: string;
  };
}

export interface MailOptions {
  from: {
    name: string;
    address: string;
  };
  to: string;
  subject: string;
  html: string;
  text: string;
}
