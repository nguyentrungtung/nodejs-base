/**
 * webhook.repository.ts
 * Data access for WebhookEndpoint, WebhookSubscription, and WebhookDeliveryAttempt.
 */
import { Prisma } from '@prisma/client';
import { prisma } from '@common/db/prisma';
import { NotFoundException } from '@common/exception/not-found.exception';
import { ErrorCode } from '@common/constants/error-code.constant';

// ─── Endpoint ─────────────────────────────────────────────────────────────────

export const webhookRepository = {
  // ── Read ──────────────────────────────────────────────────────────────────

  async findById(id: string) {
    const endpoint = await prisma.webhookEndpoint.findFirst({
      where: { id, deletedAt: null },
      include: { subscriptions: true },
    });
    if (!endpoint) {
      throw new NotFoundException('Webhook endpoint not found', {
        code: ErrorCode.WEBHOOK_NOT_FOUND,
      });
    }
    return endpoint;
  },

  async findAll(filters?: { isActive?: boolean }) {
    return prisma.webhookEndpoint.findMany({
      where: {
        deletedAt: null,
        ...(filters?.isActive !== undefined ? { isActive: filters.isActive } : {}),
      },
      include: { subscriptions: true },
      orderBy: { createdAt: 'desc' },
    });
  },

  async findSubscribersByEventType(eventType: string) {
    const subs = await prisma.webhookSubscription.findMany({
      where: {
        eventType,
        webhook: { isActive: true, deletedAt: null },
      },
      include: {
        webhook: {
          select: {
            id: true,
            targetUrl: true,
            signingSecret: true,
            fieldExclusions: true,
          },
        },
      },
    });
    return subs.map((s) => s.webhook);
  },

  // ── Write ─────────────────────────────────────────────────────────────────

  async create(data: {
    name: string;
    targetUrl: string;
    signingSecret: string;
    fieldExclusions: string[];
    createdBy: string;
    updatedBy: string;
    eventTypes: string[];
  }) {
    return prisma.$transaction(async (tx) => {
      const endpoint = await tx.webhookEndpoint.create({
        data: {
          name: data.name,
          targetUrl: data.targetUrl,
          signingSecret: data.signingSecret,
          fieldExclusions: data.fieldExclusions,
          createdBy: data.createdBy,
          updatedBy: data.updatedBy,
        },
      });
      if (data.eventTypes.length > 0) {
        await tx.webhookSubscription.createMany({
          data: data.eventTypes.map((eventType) => ({
            webhookId: endpoint.id,
            eventType,
          })),
        });
      }
      return tx.webhookEndpoint.findUniqueOrThrow({
        where: { id: endpoint.id },
        include: { subscriptions: true },
      });
    });
  },

  async update(
    id: string,
    data: {
      name?: string;
      targetUrl?: string;
      fieldExclusions?: string[];
      isActive?: boolean;
      updatedBy: string;
      eventTypes?: string[];
    },
  ) {
    return prisma.$transaction(async (tx) => {
      const { eventTypes, updatedBy, ...endpointData } = data;
      await tx.webhookEndpoint.update({
        where: { id },
        data: { ...endpointData, updatedBy },
      });
      if (eventTypes !== undefined) {
        await tx.webhookSubscription.deleteMany({ where: { webhookId: id } });
        if (eventTypes.length > 0) {
          await tx.webhookSubscription.createMany({
            data: eventTypes.map((eventType) => ({ webhookId: id, eventType })),
          });
        }
      }
      return tx.webhookEndpoint.findUniqueOrThrow({
        where: { id },
        include: { subscriptions: true },
      });
    });
  },

  async softDelete(id: string) {
    return prisma.webhookEndpoint.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  },

  // ── Delivery Attempts ─────────────────────────────────────────────────────

  async createDeliveryAttempt(data: {
    webhookId: string;
    eventId: string;
    eventType: string;
    payloadSnapshot: Record<string, unknown>;
    status: string;
  }) {
    return prisma.webhookDeliveryAttempt.create({
      data: {
        webhookId: data.webhookId,
        eventId: data.eventId,
        eventType: data.eventType,
        payloadSnapshot: data.payloadSnapshot as Prisma.InputJsonValue,
        status: data.status,
      },
    });
  },

  async updateDeliveryAttempt(
    id: string,
    data: Prisma.WebhookDeliveryAttemptUpdateInput,
  ) {
    return prisma.webhookDeliveryAttempt.update({
      where: { id },
      data,
    });
  },

  async listDeliveryAttempts(
    webhookId: string,
    filters?: { status?: string; limit?: number; offset?: number },
  ) {
    const limit = filters?.limit ?? 50;
    const offset = filters?.offset ?? 0;
    const [items, total] = await Promise.all([
      prisma.webhookDeliveryAttempt.findMany({
        where: {
          webhookId,
          ...(filters?.status ? { status: filters.status } : {}),
        },
        orderBy: { createdAt: 'desc' },
        take: limit,
        skip: offset,
      }),
      prisma.webhookDeliveryAttempt.count({
        where: {
          webhookId,
          ...(filters?.status ? { status: filters.status } : {}),
        },
      }),
    ]);
    return { items, total, limit, offset };
  },

  async findDeliveryAttemptById(id: string) {
    const attempt = await prisma.webhookDeliveryAttempt.findUnique({
      where: { id },
    });
    if (!attempt) {
      throw new NotFoundException('Delivery attempt not found', {
        code: ErrorCode.WEBHOOK_DELIVERY_NOT_FOUND,
      });
    }
    return attempt;
  },
};
