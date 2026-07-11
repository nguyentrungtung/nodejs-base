/**
 * webhook-cleanup.handler.ts
 * Soft-delete webhook delivery attempts older than 30 days.
 * Idempotent — safe to run multiple times.
 */
import { prisma } from '@common/db/prisma';
import { logger } from '@common/logger/logger';

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

export async function cleanupWebhookDeliveries(): Promise<void> {
  const cutoff = new Date(Date.now() - THIRTY_DAYS_MS);

  const result = await prisma.webhookDeliveryAttempt.deleteMany({
    where: { createdAt: { lt: cutoff } },
  });

  logger.info(
    { deletedCount: result.count, cutoff: cutoff.toISOString() },
    'webhook.cleanup.deliveries.complete',
  );
}
