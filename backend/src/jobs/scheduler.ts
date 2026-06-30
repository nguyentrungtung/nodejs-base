// T033 — BullMQ scheduler: registers the daily event-notification cron job
// Import this module as a side-effect in server.ts (when queue driver !== 'memory')

import { Queue } from 'bullmq';
import { createBullMQConnection } from '@common/cache/redis';
import { createWorker } from '@common/queue/worker';
import { logger } from '@common/logger/logger';
import { processEventNotifications } from '../modules/event-calendar/event-calendar.jobs';

const QUEUE_NAME = 'event-calendar';
const SCHEDULER_ID = 'event-notification-scanner';
const CRON_PATTERN = '0 0 * * *'; // daily at midnight

// Module-scoped so closeEventCalendarScheduler() can reach it
let eventCalendarQueue: Queue | null = null;

/**
 * Registers the event-calendar BullMQ queue, daily cron scheduler, and worker.
 * Safe to call on every app restart — `upsertJobScheduler` is idempotent.
 */
export async function registerEventCalendarScheduler(): Promise<void> {
  eventCalendarQueue = new Queue(QUEUE_NAME, {
    connection: createBullMQConnection(),
    defaultJobOptions: {
      removeOnComplete: 50,
      removeOnFail: 100,
      attempts: 3,
      backoff: { type: 'exponential', delay: 5_000 },
    },
  });

  // Upsert the repeatable job scheduler (idempotent — safe on every restart)
  await eventCalendarQueue.upsertJobScheduler(
    SCHEDULER_ID,
    { pattern: CRON_PATTERN },
    { name: 'process-event-notifications', data: {} },
  );

  logger.info(
    { queue: QUEUE_NAME, scheduler: SCHEDULER_ID, cron: CRON_PATTERN },
    'Event calendar notification scheduler registered',
  );

  // Worker processes each triggered job
  createWorker(QUEUE_NAME, async () => {
    await processEventNotifications();
  });

  logger.info({ queue: QUEUE_NAME }, 'Event calendar notification worker registered');
}

/**
 * Closes the BullMQ Queue connection. Call during graceful shutdown.
 */
export async function closeEventCalendarScheduler(): Promise<void> {
  if (eventCalendarQueue) {
    await eventCalendarQueue.close();
    eventCalendarQueue = null;
  }
}
