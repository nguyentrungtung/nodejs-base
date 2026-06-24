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
}): Promise<NotificationSummary> {
  const notification = await prisma.notification.create({
    data: {
      userId: dto.userId,
      type: dto.type,
      title: dto.title,
      body: dto.body,
      payload: dto.payload ?? undefined,
      channel: dto.channel,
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
