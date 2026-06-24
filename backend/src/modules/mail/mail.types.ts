export interface MailOptions {
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
  from?: string;
  replyTo?: string;
  attachments?: MailAttachment[];
}

export interface MailAttachment {
  filename: string;
  content: Buffer | string;
  contentType?: string;
}

export interface SendVerificationEmailData {
  to: string;
  name: string;
  verificationUrl: string;
}

export interface SendPasswordResetEmailData {
  to: string;
  name: string;
  resetUrl: string;
  expiryMinutes: number;
}

export interface SendWelcomeEmailData {
  to: string;
  name: string;
  appUrl: string;
}
