// Registers all enabled scheduled jobs from tbl_scheduled_jobs via SchedulerRegistry.
// Safe to call on every app restart — upsertSchedule is idempotent.

import { createWorker } from '@common/queue/worker';
import { QUEUES } from '@common/queue/queue-registry';
import { logger } from '@common/logger/logger';
import { schedulerRegistry } from './scheduler-registry';
import { processEventNotifications } from '../modules/event-calendar/event-calendar.jobs';
import './register-handlers';

const openQueues: import('bullmq').Queue[] = [];

export async function registerAllSchedulers(): Promise<void> {
  // Load all enabled scheduled jobs from DB into BullMQ
  await schedulerRegistry.loadFromDatabase();

  // Register workers for each queue
  createWorker(QUEUES.EVENT_CALENDAR, async (job) => {
    if (job.name === 'event-calendar.process-notifications') {
      await processEventNotifications();
    }
  });

  createWorker(QUEUES.LOW, async (job) => {
    if (job.name === 'report.generate-nightly') {
      const { generateNightlyReport } = await import('./handlers/nightly-report.handler');
      await generateNightlyReport();
    }
    if (job.name === 'maintenance.cleanup-expired') {
      const { runMaintenanceCleanup } = await import('./handlers/maintenance.handler');
      await runMaintenanceCleanup();
    }
    if (job.name === 'maintenance.alert-dlq') {
      const { checkDlqAlert } = await import('./handlers/dlq-alert.handler');
      await checkDlqAlert();
    }
    if (job.name === 'webhook.cleanup-deliveries') {
      const { cleanupWebhookDeliveries } = await import('./handlers/webhook-cleanup.handler');
      await cleanupWebhookDeliveries();
    }
    // Generic shell script runner: jobData = { scriptPath, args?, timeoutMs? }
    if (job.name === 'shell.execute-script') {
      const { runShellScript } = await import('./handlers/shell-script.handler');
      await runShellScript(job.data, job.data?.schedulerName);
    }
  });

  createWorker(QUEUES.LIFECYCLE, async (job) => {
    if (job.name === 'lifecycle.evaluate-users') {
      const { evaluateUserLifecycle } = await import('./handlers/user-lifecycle.handler');
      await evaluateUserLifecycle();
    }
  });

  createWorker(QUEUES.WEBHOOK, async (job) => {
    if (job.name === 'webhook.deliver') {
      const { webhookDeliverHandler } = await import('../modules/webhook/webhook.jobs');
      await webhookDeliverHandler(job.data);
    }
    if (job.name === 'integration.deliver') {
      const { integrationDeliverHandler } = await import('../modules/webhook/webhook.jobs');
      await integrationDeliverHandler(job.data);
    }
  });

  createWorker(QUEUES.NOTIFICATION, async (job) => {
    if (job.name === 'notification.broadcast') {
      const { processBroadcastJob } = await import('../modules/notification/broadcast.handler');
      await processBroadcastJob(job.data as { broadcastId: string });
    }
    if (job.name === 'notification.cleanup') {
      const { processNotificationCleanup } = await import('../modules/notification/cleanup.handler');
      await processNotificationCleanup();
    }
  });

  logger.info('All scheduled jobs and workers registered');
}

export async function closeAllSchedulers(): Promise<void> {
  await Promise.all(openQueues.map((q) => q.close()));
  openQueues.length = 0;
}

// Keep backward-compat export for code that imports the old name
/** @deprecated Use registerAllSchedulers() */
export async function registerEventCalendarScheduler(): Promise<void> {
  return registerAllSchedulers();
}
/** @deprecated Use closeAllSchedulers() */
export async function closeEventCalendarScheduler(): Promise<void> {
  return closeAllSchedulers();
}
