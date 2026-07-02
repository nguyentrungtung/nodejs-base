/**
 * webhook.jobs.ts
 * BullMQ job handler for webhook delivery.
 */
import { Prisma } from '@prisma/client';
import { deliverWebhook } from './delivery.service';
import { webhookRepository } from './webhook.repository';
import type { WebhookDeliverPayload } from './webhook.types';
import { logger } from '@common/logger/logger';

const TWENTY_FOUR_HOURS = 24 * 60 * 60 * 1000;

export const WEBHOOK_JOB_NAMES = {
  DELIVER: 'webhook.deliver',
} as const;

/**
 * Job handler invoked by the webhook BullMQ worker.
 * Receives the raw payload stored in the job data field.
 */
export async function webhookDeliverHandler(payload: WebhookDeliverPayload): Promise<void> {
  const { deliveryAttemptId, webhookId, eventType, data } = payload;

  const attempt = await webhookRepository.findDeliveryAttemptById(deliveryAttemptId);
  const endpoint = await webhookRepository.findById(webhookId);

  // 24-hour expiry: permanently fail deliveries that have been retrying too long
  const firstAttemptedAt = attempt.firstAttemptedAt ?? new Date();
  if (Date.now() - firstAttemptedAt.getTime() > TWENTY_FOUR_HOURS) {
    await webhookRepository.updateDeliveryAttempt(deliveryAttemptId, {
      status: 'permanently_failed',
      permanentlyFailedAt: new Date(),
    });
    logger.warn(
      { webhookId, deliveryAttemptId, eventType },
      'webhook.deliver.permanently_failed — exceeded 24h window',
    );
    return;
  }

  // Mark in-progress
  const updateInProgress: Prisma.WebhookDeliveryAttemptUpdateInput = {
    status: 'retrying',
    attemptCount: { increment: 1 },
    lastAttemptedAt: new Date(),
  };
  if (!attempt.firstAttemptedAt) {
    updateInProgress.firstAttemptedAt = new Date();
  }
  await webhookRepository.updateDeliveryAttempt(deliveryAttemptId, updateInProgress);

  const fieldExclusions = Array.isArray(endpoint.fieldExclusions)
    ? (endpoint.fieldExclusions as string[])
    : [];

  const result = await deliverWebhook({
    webhookId,
    targetUrl: endpoint.targetUrl,
    signingSecret: endpoint.signingSecret,
    eventType,
    eventVersion: 1,
    data,
    fieldExclusions,
  });

  if (result.statusCode >= 200 && result.statusCode < 300) {
    await webhookRepository.updateDeliveryAttempt(deliveryAttemptId, {
      status: 'success',
      httpStatusCode: result.statusCode,
      responseBody: result.body,
    });
  } else {
    // Update status but throw to let BullMQ handle retry with backoff
    await webhookRepository.updateDeliveryAttempt(deliveryAttemptId, {
      status: 'retrying',
      httpStatusCode: result.statusCode,
      responseBody: result.body,
    });
    throw new Error(`Webhook delivery failed: HTTP ${result.statusCode}`);
  }
}
