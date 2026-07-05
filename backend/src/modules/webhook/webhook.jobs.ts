/**
 * webhook.jobs.ts
 * BullMQ job handlers for webhook delivery and integration fan-out.
 */
import { Prisma } from '@prisma/client';
import { deliverWebhook } from './delivery.service';
import { webhookRepository } from './webhook.repository';
import { integrationRepository } from './integration.repository';
import { integrationService } from './integration.service';
import type { WebhookDeliverPayload, IntegrationDeliverPayload } from './webhook.types';
import { logger } from '@common/logger/logger';
import { dispatchNotification } from '@modules/notification'; // P7: import through module index, not service file

const TWENTY_FOUR_HOURS = 24 * 60 * 60 * 1000;

export const WEBHOOK_JOB_NAMES = {
  DELIVER: 'webhook.deliver',
  INTEGRATION_DELIVER: 'integration.deliver',
} as const;

/**
 * Job handler for outbound webhook delivery.
 * Receives the raw payload stored in the job data field.
 */
export async function webhookDeliverHandler(payload: WebhookDeliverPayload): Promise<void> {
  const { deliveryAttemptId, webhookId, eventType, eventId, data } = payload;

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

    // P7 Mechanism 1: notify via notification module public API (index.ts export)
    // Fire-and-forget — failure is logged but does not block or retry delivery logic
    try {
      await dispatchNotification({
        userId: endpoint.createdBy,
        type: 'webhook.permanently_failed',
        title: 'Webhook delivery permanently failed',
        body: `Webhook endpoint "${endpoint.name}" could not deliver event "${eventType}" after 24 hours of retries.`,
        payload: { webhookId, deliveryAttemptId, eventType },
        channels: ['inapp'],
      });
    } catch (notifErr) {
      logger.error(
        { err: notifErr, webhookId, deliveryAttemptId },
        'webhook.deliver.permanently_failed — failed to send owner notification',
      );
    }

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

  // H1 fix: pass eventId so envelope id == delivery log id == consumer dedup key
  const result = await deliverWebhook({
    webhookId,
    targetUrl: endpoint.targetUrl,
    signingSecret: endpoint.signingSecret,
    eventType,
    eventVersion: 1,
    eventId,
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

/**
 * Job handler for marketplace integration fan-out (C2 fix).
 * Runs asynchronously via BullMQ — no longer blocks the domain event handler.
 * BullMQ handles retries with exponential backoff if the adapter call fails.
 */
export async function integrationDeliverHandler(payload: IntegrationDeliverPayload): Promise<void> {
  const { connectorId, connectorType, eventType, data } = payload;

  const connector = await integrationRepository.findById(connectorId);

  await integrationService.sendEventToConnector(
    connector.id,
    connector.connectorType,
    connector.config,
    Array.isArray(connector.subscribedEvents) ? connector.subscribedEvents as string[] : [],
    eventType,
    data,
  );

  logger.info(
    { connectorId, connectorType, eventType },
    'integration.deliver.success',
  );
}
