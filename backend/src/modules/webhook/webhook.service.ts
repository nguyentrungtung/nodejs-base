/**
 * webhook.service.ts
 * Business logic for webhook endpoint management and delivery operations.
 */
import crypto from 'node:crypto';
import { webhookRepository } from './webhook.repository';
import { jobDispatcher } from '@common/queue';
import { QUEUES } from '@common/queue/queue-registry';
import { NotFoundException } from '@common/exception/not-found.exception';
import { UnprocessableException } from '@common/exception/unprocessable.exception';
import { ErrorCode } from '@common/constants/error-code.constant';
import type { CreateWebhookEndpointDto, UpdateWebhookEndpointDto, ListDeliveriesQueryDto } from './webhook.schema';
import { WEBHOOK_JOB_NAMES } from './webhook.jobs';
import type { WebhookDeliverPayload } from './webhook.types';

// ─── Endpoint CRUD ────────────────────────────────────────────────────────────

export const webhookService = {
  async createEndpoint(dto: CreateWebhookEndpointDto, userId: string) {
    // Generate 32-byte plaintext secret; returned once on creation
    const signingSecret = crypto.randomBytes(32).toString('hex');

    const endpoint = await webhookRepository.create({
      name: dto.name,
      targetUrl: dto.targetUrl,
      signingSecret,
      fieldExclusions: dto.fieldExclusions,
      createdBy: userId,
      updatedBy: userId,
      eventTypes: dto.eventTypes,
    });

    return {
      ...endpoint,
      signingSecret, // exposed once; not returned in subsequent reads
      subscriptions: endpoint.subscriptions.map((s) => s.eventType),
    };
  },

  async updateEndpoint(id: string, dto: UpdateWebhookEndpointDto, userId: string) {
    // Verify endpoint exists first
    await webhookRepository.findById(id);

    const endpoint = await webhookRepository.update(id, {
      name: dto.name,
      targetUrl: dto.targetUrl,
      fieldExclusions: dto.fieldExclusions,
      isActive: dto.isActive,
      updatedBy: userId,
      eventTypes: dto.eventTypes,
    });

    // Never expose signingSecret on update — use destructuring to omit properly
    const { signingSecret: _secret, ...safeEndpoint } = endpoint;
    return {
      ...safeEndpoint,
      subscriptions: endpoint.subscriptions.map((s) => s.eventType),
    };
  },

  async deleteEndpoint(id: string): Promise<void> {
    await webhookRepository.findById(id); // throws if not found
    await webhookRepository.softDelete(id);
  },

  async listEndpoints(filters?: { isActive?: boolean }) {
    const endpoints = await webhookRepository.findAll(filters);
    return endpoints.map((e) => {
      const { signingSecret: _secret, ...safeEndpoint } = e;
      return {
        ...safeEndpoint,
        subscriptions: e.subscriptions.map((s) => s.eventType),
      };
    });
  },

  async getEndpointById(id: string) {
    const endpoint = await webhookRepository.findById(id);
    const { signingSecret: _secret, ...safeEndpoint } = endpoint;
    return {
      ...safeEndpoint,
      subscriptions: endpoint.subscriptions.map((s) => s.eventType),
    };
  },

  // ─── Delivery Log ───────────────────────────────────────────────────────────

  async listDeliveries(webhookId: string, query: ListDeliveriesQueryDto) {
    await webhookRepository.findById(webhookId); // verify endpoint exists
    return webhookRepository.listDeliveryAttempts(webhookId, {
      status: query.status,
      limit: query.limit,
      offset: query.offset,
    });
  },

  async resendDelivery(webhookId: string, deliveryId: string): Promise<void> {
    const attempt = await webhookRepository.findDeliveryAttemptById(deliveryId);

    // Verify attempt belongs to this webhook
    if (attempt.webhookId !== webhookId) {
      throw new NotFoundException('Delivery attempt not found', {
        code: ErrorCode.WEBHOOK_DELIVERY_NOT_FOUND,
      });
    }

    // Only permanently_failed deliveries can be re-sent
    if (attempt.status !== 'permanently_failed') {
      throw new UnprocessableException(
        'Only permanently failed deliveries can be re-sent',
        { code: ErrorCode.WEBHOOK_DELIVERY_NOT_RESENDABLE, currentStatus: attempt.status },
      );
    }

    // Reset to pending and re-enqueue
    await webhookRepository.updateDeliveryAttempt(deliveryId, {
      status: 'pending',
      permanentlyFailedAt: null,
    });

    const eventId = crypto.randomBytes(16).toString('hex');
    const jobPayload: WebhookDeliverPayload = {
      deliveryAttemptId: deliveryId,
      webhookId,
      eventType: attempt.eventType,
      eventId,
      data: attempt.payloadSnapshot as Record<string, unknown>,
    };

    await jobDispatcher.enqueue(
      QUEUES.WEBHOOK,
      WEBHOOK_JOB_NAMES.DELIVER,
      jobPayload,
      { priority: 'high' },
    );
  },
};
