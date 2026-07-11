/**
 * channel.repository.ts
 * Data access for WebhookInboundChannel and WebhookInboundLog.
 */
import { Prisma } from '@prisma/client';
import { prisma } from '@common/db/prisma';
import { NotFoundException } from '@common/exception/not-found.exception';
import { ErrorCode } from '@common/constants/error-code.constant';

export const channelRepository = {
  async findBySlug(slug: string) {
    const channel = await prisma.webhookInboundChannel.findFirst({
      where: { slug, deletedAt: null },
    });
    if (!channel) {
      throw new NotFoundException('Inbound channel not found', { code: ErrorCode.WEBHOOK_CHANNEL_NOT_FOUND });
    }
    return channel;
  },

  async findBySlugOrNull(slug: string) {
    return prisma.webhookInboundChannel.findFirst({
      where: { slug, deletedAt: null },
    });
  },

  async findById(id: string) {
    const channel = await prisma.webhookInboundChannel.findFirst({
      where: { id, deletedAt: null },
    });
    if (!channel) {
      throw new NotFoundException('Inbound channel not found', { code: ErrorCode.WEBHOOK_CHANNEL_NOT_FOUND });
    }
    return channel;
  },

  async findAll() {
    return prisma.webhookInboundChannel.findMany({
      where: { deletedAt: null },
      orderBy: { createdAt: 'desc' },
    });
  },

  async create(data: {
    name: string;
    slug: string;
    signingSecret: string;
    rateLimit: number;
    ipAllowlist: string[] | null;
    createdBy: string;
    updatedBy: string;
  }) {
    return prisma.webhookInboundChannel.create({
      data: {
        name: data.name,
        slug: data.slug,
        signingSecret: data.signingSecret,
        rateLimit: data.rateLimit,
        ...(data.ipAllowlist !== null ? { ipAllowlist: data.ipAllowlist } : {}),
        createdBy: data.createdBy,
        updatedBy: data.updatedBy,
      },
    });
  },

  async update(
    id: string,
    data: {
      name?: string;
      rateLimit?: number;
      ipAllowlist?: string[] | null;
      isActive?: boolean;
      updatedBy: string;
    },
  ) {
    const { ipAllowlist, ...rest } = data;
    const updateData: Prisma.WebhookInboundChannelUpdateInput = { ...rest };
    if (ipAllowlist !== undefined) {
      updateData.ipAllowlist = ipAllowlist ?? Prisma.JsonNull;
    }
    return prisma.webhookInboundChannel.update({
      where: { id },
      data: updateData,
    });
  },

  async softDelete(id: string) {
    return prisma.webhookInboundChannel.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  },

  async rotateSecret(id: string, newSecret: string, updatedBy: string) {
    return prisma.webhookInboundChannel.update({
      where: { id },
      data: { signingSecret: newSecret, updatedBy },
    });
  },

  async createInboundLog(data: {
    channelId: string;
    sourceIp: string;
    eventType: string;
    signatureValid: boolean;
    processingStatus: string;
    processingError?: string;
    payloadSize: number;
    payloadHash: string;
  }) {
    return prisma.webhookInboundLog.create({
      data: {
        channelId: data.channelId,
        sourceIp: data.sourceIp,
        eventType: data.eventType,
        signatureValid: data.signatureValid,
        processingStatus: data.processingStatus,
        processingError: data.processingError,
        payloadSize: data.payloadSize,
        payloadHash: data.payloadHash,
      },
    });
  },

  async listInboundLogs(
    channelId: string,
    filters?: { status?: string; limit?: number; offset?: number },
  ) {
    const limit = filters?.limit ?? 50;
    const offset = filters?.offset ?? 0;
    const [items, total] = await Promise.all([
      prisma.webhookInboundLog.findMany({
        where: {
          channelId,
          ...(filters?.status ? { processingStatus: filters.status } : {}),
        },
        orderBy: { receivedAt: 'desc' },
        take: limit,
        skip: offset,
      }),
      prisma.webhookInboundLog.count({
        where: {
          channelId,
          ...(filters?.status ? { processingStatus: filters.status } : {}),
        },
      }),
    ]);
    return { items, total, limit, offset };
  },

  async findDuplicateLog(channelId: string, payloadHash: string, withinMinutes: number) {
    const since = new Date(Date.now() - withinMinutes * 60 * 1000);
    return prisma.webhookInboundLog.findFirst({
      where: {
        channelId,
        payloadHash,
        receivedAt: { gte: since },
      },
    });
  },
};
