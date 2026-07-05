/**
 * webhook.events.ts
 * Subscribe to domain events and fan-out to webhook subscribers and integration connectors.
 *
 * C2 fix: integration fan-out is now enqueued as BullMQ jobs (WEBHOOK queue, integration.deliver)
 * instead of calling integrationService directly. This prevents slow/failing external HTTP
 * calls (Slack, Zapier, WooCommerce) from blocking the event loop, and adds automatic retry.
 */
import crypto from 'node:crypto';
import { eventBus } from '@common/events';
import { jobDispatcher } from '@common/queue';
import { QUEUES } from '@common/queue/queue-registry';
import { logger } from '@common/logger/logger';
import { webhookRepository } from './webhook.repository';
import { integrationRepository } from './integration.repository';
import type { DomainEvents } from '@common/events/domain-events';
import type { WebhookDeliverPayload, IntegrationDeliverPayload } from './webhook.types';
import { WEBHOOK_JOB_NAMES } from './webhook.jobs';

// Webhook-triggering business events defined in domain-events.ts
const WEBHOOK_EVENTS: ReadonlyArray<keyof DomainEvents> = [
  'order.confirmed',
  'order.shipped',
  'order.delivered',
  'order.cancelled',
  'user.created',
  'payment.received',
] as const;

async function dispatchWebhookJobs(
  eventType: keyof DomainEvents,
  data: Record<string, unknown>,
): Promise<void> {
  const eventTypeStr = String(eventType);

  // Fan-out to registered outbound webhook endpoints
  try {
    const subscribers = await webhookRepository.findSubscribersByEventType(eventTypeStr);
    for (const endpoint of subscribers) {
      const eventId = crypto.randomBytes(16).toString('hex');
      const attempt = await webhookRepository.createDeliveryAttempt({
        webhookId: endpoint.id,
        eventId,
        eventType: eventTypeStr,
        payloadSnapshot: data,
        status: 'pending',
      });

      const jobPayload: WebhookDeliverPayload = {
        deliveryAttemptId: attempt.id,
        webhookId: endpoint.id,
        eventType: eventTypeStr,
        eventId,
        data,
      };

      await jobDispatcher.enqueue(
        QUEUES.WEBHOOK,
        WEBHOOK_JOB_NAMES.DELIVER,
        jobPayload,
        { priority: 'high' },
      );
    }
  } catch (err) {
    logger.error({ err, eventType }, 'webhook.events.dispatch.outbound.error');
  }

  // C2 fix: fan-out to integration connectors via queue — no direct HTTP calls here.
  // integrationRepository.findActiveByEventType is a fast DB lookup (stays synchronous).
  // The actual adapter.send() runs in integrationDeliverHandler inside the WEBHOOK worker.
  try {
    const connectors = await integrationRepository.findActiveByEventType(eventTypeStr);
    for (const connector of connectors) {
      const jobPayload: IntegrationDeliverPayload = {
        connectorId: connector.id,
        connectorType: connector.connectorType,
        eventType: eventTypeStr,
        data,
      };

      await jobDispatcher.enqueue(
        QUEUES.WEBHOOK,
        WEBHOOK_JOB_NAMES.INTEGRATION_DELIVER,
        jobPayload,
        { priority: 'high' },
      );
    }
  } catch (err) {
    logger.error({ err, eventType }, 'webhook.events.dispatch.integration.fanout.error');
  }
}

export function registerWebhookEventListeners(): void {
  for (const eventType of WEBHOOK_EVENTS) {
    eventBus.on(eventType, (payload) => {
      void dispatchWebhookJobs(eventType, payload as Record<string, unknown>);
    });
  }
  logger.info({ events: WEBHOOK_EVENTS }, 'webhook.events.registered');
}
