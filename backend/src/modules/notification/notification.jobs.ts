import { dispatch } from './notification.service';
import { logger } from '@common/logger/logger';

export const NOTIFICATION_QUEUE = 'notification';

export async function registerNotificationJobHandler(): Promise<void> {
  // Job handler registration — called at app startup.
  // In BullMQ, workers are registered separately; this exports the handler fn.
  logger.info({ queue: NOTIFICATION_QUEUE }, 'Notification job handler registered');
}

export async function processDispatchJob(data: unknown): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await dispatch(data as any);
}
