import { eventBus } from '../../common/events';
import { jobDispatcher } from '../../common/queue';
import { MAIL_QUEUE } from '../mail/mail.jobs';
import { logger } from '../../common/logger/logger';

export function registerAuthListeners(): void {
  eventBus.on('user.registered', async (payload) => {
    logger.debug({ userId: payload.userId }, 'User registered event received');
    // Welcome email is sent via job after email verification
  });

  eventBus.on('email.verified', async (payload) => {
    try {
      await jobDispatcher.enqueue(MAIL_QUEUE, 'send-welcome-email', {
        to: payload.email,
        name: payload.email.split('@')[0],
        appUrl: process.env['BASE_URL'] ?? 'http://localhost:3000',
      });
    } catch (err) {
      logger.error({ err, email: payload.email }, 'Failed to enqueue welcome email on verification');
    }
  });
}
