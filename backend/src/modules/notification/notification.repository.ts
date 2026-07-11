import { prisma } from '@common/db/prisma';
import {
  PaginationQuery,
  PaginatedResult,
  buildPaginatedResult,
  getSkip,
} from '@common/utils/pagination.util';
import { NotificationSummary } from './notification.types';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapNotification(n: any): NotificationSummary {
  return {
    id: n.id,
    type: n.type,
    title: n.title,
    body: n.body,
    payload: n.payload ?? null,
    channel: n.channel,
    readAt: n.readAt ?? null,
    sentAt: n.sentAt ?? null,
    errorMessage: n.errorMessage ?? null,
    createdAt: n.createdAt,
  };
}

export async function create(dto: {
  userId: string;
  type: string;
  title: string;
  body: string;
  payload?: Record<string, unknown>;
  channel: string;
  deduplicationKey?: string;
}): Promise<NotificationSummary> {
  const notification = await prisma.notification.create({
    data: {
      userId: dto.userId,
      type: dto.type,
      title: dto.title,
      body: dto.body,
      payload: (dto.payload as any) ?? undefined,
      channel: dto.channel,
      deduplicationKey: dto.deduplicationKey ?? undefined,
    },
  });
  return mapNotification(notification);
}

export async function findByUserId(
  userId: string,
  pagination: PaginationQuery
): Promise<PaginatedResult<NotificationSummary>> {
  const skip = getSkip(pagination);
  const [items, total] = await Promise.all([
    prisma.notification.findMany({
      where: { userId },
      skip,
      take: pagination.size,
      orderBy: { createdAt: pagination.order ?? 'desc' },
    }),
    prisma.notification.count({ where: { userId } }),
  ]);
  return buildPaginatedResult(items.map(mapNotification), total, pagination);
}

export async function markAsRead(id: string, userId: string): Promise<void> {
  await prisma.notification.updateMany({
    where: { id, userId },
    data: { readAt: new Date() },
  });
}

export async function markAllAsRead(userId: string): Promise<void> {
  await prisma.notification.updateMany({
    where: { userId, readAt: null },
    data: { readAt: new Date() },
  });
}

export async function countUnread(userId: string): Promise<number> {
  return prisma.notification.count({
    where: { userId, readAt: null },
  });
}

export async function setSentAt(notificationId: string): Promise<void> {
  await prisma.notification.update({
    where: { id: notificationId },
    data: { sentAt: new Date() },
  });
}

export async function setErrorMessage(notificationId: string, message: string): Promise<void> {
  await prisma.notification.update({
    where: { id: notificationId },
    data: { errorMessage: message.slice(0, 1000) },
  });
}

export async function isChannelEnabled(userId: string, channel: string, type: string): Promise<boolean> {
  const pref = await prisma.notificationPreference.findUnique({
    where: { userId_channel_type: { userId, channel, type } },
    select: { enabled: true },
  });
  return pref === null ? true : pref.enabled;
}

export async function listPreferencesByUser(userId: string) {
  return prisma.notificationPreference.findMany({
    where: { userId },
    select: { id: true, channel: true, type: true, enabled: true },
  });
}

export async function upsertPreference(
  userId: string,
  channel: string,
  type: string,
  enabled: boolean,
) {
  return prisma.notificationPreference.upsert({
    where: { userId_channel_type: { userId, channel, type } },
    update: { enabled },
    create: { userId, channel, type, enabled },
    select: { id: true, channel: true, type: true, enabled: true },
  });
}

export async function findDuplicate(params: {
  userId: string;
  type: string;
  channel: string;
  deduplicationKey: string;
  windowHours: number;
}): Promise<boolean> {
  const since = new Date(Date.now() - params.windowHours * 3_600_000);
  const existing = await prisma.notification.findFirst({
    where: {
      userId: params.userId,
      type: params.type,
      channel: params.channel,
      deduplicationKey: params.deduplicationKey,
      createdAt: { gte: since },
    },
    select: { id: true },
  });
  return existing !== null;
}
