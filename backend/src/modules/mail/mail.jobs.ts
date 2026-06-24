import { Job } from 'bullmq';
import { mailService } from './mail.service';
import { logger } from '../../common/logger/logger';
import {
  SendVerificationEmailData,
  SendPasswordResetEmailData,
  SendWelcomeEmailData,
} from './mail.types';

export const MAIL_QUEUE = 'mail';

export async function sendVerificationEmailJob(job: Job<SendVerificationEmailData>): Promise<void> {
  const { to, name, verificationUrl } = job.data;
  try {
    const html = mailService.renderTemplate('verify-email', { name, verificationUrl });
    await mailService.sendMail({
      to,
      subject: 'Verify your email address',
      html,
    });
  } catch (error) {
    logger.error({ jobId: job.id, to, error }, 'Failed to send verification email');
    throw error;
  }
}

export async function sendPasswordResetEmailJob(job: Job<SendPasswordResetEmailData>): Promise<void> {
  const { to, name, resetUrl, expiryMinutes } = job.data;
  try {
    const html = mailService.renderTemplate('password-reset', {
      name,
      resetUrl,
      expiryMinutes: String(expiryMinutes),
    });
    await mailService.sendMail({
      to,
      subject: 'Reset your password',
      html,
    });
  } catch (error) {
    logger.error({ jobId: job.id, to, error }, 'Failed to send password reset email');
    throw error;
  }
}

export async function sendWelcomeEmailJob(job: Job<SendWelcomeEmailData>): Promise<void> {
  const { to, name, appUrl } = job.data;
  try {
    const html = mailService.renderTemplate('welcome', { name, appUrl });
    await mailService.sendMail({
      to,
      subject: 'Welcome to MyApp!',
      html,
    });
  } catch (error) {
    logger.error({ jobId: job.id, to, error }, 'Failed to send welcome email');
    throw error;
  }
}
