/**
 * webhook.events.ts
 * Subscribe to domain events and fan-out to webhook subscribers via job queue.
 */
import { nanoid } from 'nanoid';
import { eventBus } from '@common/events';
import { jobDispatcher } from '@common/queue';
import { QUEUES } from '@common/queue/queue-registry';
import { logger } from '@common/logger/logger';
import { webhookRepository } from './webhook.repository';
import type { DomainEvents } from '@common/events/domain-events';
import type { WebhookDeliverPayload } from './webhook.types';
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
  try {
    const subscribers = await webhookRepository.findSubscribersByEventType(String(eventType));
    for (const endpoint of subscribers) {
      const eventId = nanoid();
      const attempt = await webhookRepository.createDeliveryAttempt({
        webhookId: endpoint.id,
        eventId,
        eventType: String(eventType),
        payloadSnapshot: data,
        status: 'pending',
      });

      const jobPayload: WebhookDeliverPayload = {
        deliveryAttemptId: attempt.id,
        webhookId: endpoint.id,
        eventType: String(eventType),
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
    logger.error({ err, eventType }, 'webhook.events.dispatch.error');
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
