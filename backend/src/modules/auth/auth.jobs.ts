import { Job } from 'bullmq';
import { mailService } from '../mail/mail.service';
import { logger } from '../../common/logger/logger';

export const AUTH_QUEUE = 'auth';

export async function sendVerificationEmailHandler(job: Job): Promise<void> {
  const { to, name, verificationUrl } = job.data as {
    to: string;
    name: string;
    verificationUrl: string;
  };
  const html = mailService.renderTemplate('verify-email', { name, verificationUrl });
  await mailService.sendMail({ to, subject: 'Verify your email address', html });
  logger.debug({ jobId: job.id, to }, 'Verification email sent');
}

export async function sendPasswordResetHandler(job: Job): Promise<void> {
  const { to, name, resetUrl, expiryMinutes } = job.data as {
    to: string;
    name: string;
    resetUrl: string;
    expiryMinutes: number;
  };
  const html = mailService.renderTemplate('password-reset', {
    name,
    resetUrl,
    expiryMinutes: String(expiryMinutes),
  });
  await mailService.sendMail({ to, subject: 'Reset your password', html });
  logger.debug({ jobId: job.id, to }, 'Password reset email sent');
}
