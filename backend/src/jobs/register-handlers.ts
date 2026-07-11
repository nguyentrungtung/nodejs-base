import { registerHandler } from '@common/queue';
import type { JobProcessor } from '@common/queue/handler-registry';

// Register all known handler keys so the service can validate jobName on create/update.
// The actual execution routing stays in scheduler.ts workers.
// Adding a new job = register it here + add the if-branch in the appropriate worker.

const placeholder: JobProcessor = async () => {};

registerHandler('report.generate-nightly', placeholder);
registerHandler('lifecycle.evaluate-users', placeholder);
registerHandler('maintenance.cleanup-expired', placeholder);
registerHandler('maintenance.alert-dlq', placeholder);
registerHandler('event-calendar.process-notifications', placeholder);
registerHandler('webhook.cleanup-deliveries', placeholder);

// Notification handlers
const broadcastHandler: JobProcessor = async (job) => {
  const { processBroadcastJob } = await import('../modules/notification/broadcast.handler');
  await processBroadcastJob(job.data as { broadcastId: string });
};

const cleanupHandler: JobProcessor = async () => {
  const { processNotificationCleanup } = await import('../modules/notification/cleanup.handler');
  await processNotificationCleanup();
};

registerHandler('notification.broadcast', broadcastHandler);
registerHandler('notification.cleanup', cleanupHandler);
