import { prisma } from '@common/db/prisma';
import { EventNotificationStatus } from '@common/constants';
import {
  CreateEventDto,
  EventDetail,
  EventNotificationSettingDto,
  EventNotificationSummary,
  EventSummary,
} from './event-calendar.types';

// ── Helpers ──────────────────────────────────────────────────────────────────

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toDateString(date: any): string {
  // Prisma Date fields come back as JS Date objects at midnight UTC
  if (date instanceof Date) {
    return date.toISOString().split('T')[0]!;
  }
  return String(date);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapSummary(e: any): EventSummary {
  return {
    id: e.id,
    title: e.title,
    colorTag: e.colorTag,
    eventDate: toDateString(e.eventDate),
    timeOfDay: e.timeOfDay ?? null,
    description: e.description ?? null,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapDetail(e: any): EventDetail {
  return {
    ...mapSummary(e),
    createdAt: e.createdAt,
    updatedAt: e.updatedAt,
  };
}

// ── Event CRUD ────────────────────────────────────────────────────────────────

export async function findByMonth(
  userId: string,
  year: number,
  month: number,
): Promise<EventSummary[]> {
  const from = new Date(Date.UTC(year, month - 1, 1));
  const to = new Date(Date.UTC(year, month, 1)); // exclusive upper bound, UTC midnight

  const rows = await prisma.event.findMany({
    where: {
      userId,
      deletedAt: null,
      eventDate: {
        gte: from,
        lt: to,
      },
    },
    orderBy: { eventDate: 'asc' },
  });

  return rows.map(mapSummary);
}

export async function findByIdAndUserId(
  id: string,
  userId: string,
): Promise<EventDetail | null> {
  const row = await prisma.event.findFirst({
    where: { id, userId, deletedAt: null },
  });
  return row ? mapDetail(row) : null;
}

export async function create(
  userId: string,
  dto: CreateEventDto,
): Promise<EventDetail> {
  const row = await prisma.event.create({
    data: {
      userId,
      title: dto.title,
      colorTag: dto.colorTag,
      eventDate: new Date(dto.eventDate),
      timeOfDay: dto.timeOfDay ?? null,
      description: dto.description ?? null,
    },
  });
  return mapDetail(row);
}

export async function update(
  id: string,
  dto: Partial<CreateEventDto>,
): Promise<EventDetail> {
  const data: Record<string, unknown> = {};
  if (dto.title !== undefined) data['title'] = dto.title;
  if (dto.colorTag !== undefined) data['colorTag'] = dto.colorTag;
  if (dto.eventDate !== undefined) data['eventDate'] = new Date(dto.eventDate);
  if (dto.timeOfDay !== undefined) data['timeOfDay'] = dto.timeOfDay;
  if (dto.description !== undefined) data['description'] = dto.description;

  const row = await prisma.event.update({
    where: { id },
    data,
  });
  return mapDetail(row);
}

export async function softDelete(id: string): Promise<void> {
  await prisma.event.update({
    where: { id },
    data: { deletedAt: new Date() },
  });
}

// ── Notification Settings ─────────────────────────────────────────────────────

export async function getNotificationSetting(
  userId: string,
): Promise<EventNotificationSettingDto | null> {
  const row = await prisma.eventNotificationSetting.findUnique({
    where: { userId },
  });
  if (!row) return null;
  return { advanceDays: row.advanceDays, isEnabled: row.isEnabled };
}

export async function upsertNotificationSetting(
  userId: string,
  dto: EventNotificationSettingDto,
): Promise<EventNotificationSettingDto> {
  const row = await prisma.eventNotificationSetting.upsert({
    where: { userId },
    update: {
      advanceDays: dto.advanceDays,
      isEnabled: dto.isEnabled,
    },
    create: {
      userId,
      advanceDays: dto.advanceDays,
      isEnabled: dto.isEnabled,
    },
  });
  return { advanceDays: row.advanceDays, isEnabled: row.isEnabled };
}

// ── Job Helpers ───────────────────────────────────────────────────────────────

export async function findAllEnabledNotificationSettings(): Promise<
  Array<{ userId: string; advanceDays: number }>
> {
  // Users with explicit enabled settings
  const explicit = await prisma.eventNotificationSetting.findMany({
    where: { isEnabled: true },
    select: { userId: true, advanceDays: true },
  });

  // Users with events but no settings row → treat as default-enabled (advanceDays=3)
  const explicitIds = explicit.map((r) => r.userId);
  const defaultUsers = await prisma.event.findMany({
    where: {
      deletedAt: null,
      ...(explicitIds.length > 0 ? { userId: { notIn: explicitIds } } : {}),
    },
    distinct: ['userId'],
    select: { userId: true },
  });

  const defaults = defaultUsers.map((r) => ({ userId: r.userId, advanceDays: 3 }));
  return [...explicit, ...defaults];
}

export async function countEventsInRange(fromDate: Date, toDate: Date): Promise<number> {
  return prisma.event.count({
    where: {
      deletedAt: null,
      eventDate: { gte: fromDate, lte: toDate },
    },
  });
}

export async function findUpcomingEvents(
  userId: string,
  fromDate: Date,
  toDate: Date,
): Promise<Array<{ id: string; title: string; colorTag: string; eventDate: Date; userId: string }>> {
  const rows = await prisma.event.findMany({
    where: {
      userId,
      deletedAt: null,
      eventDate: { gte: fromDate, lte: toDate },
    },
    select: {
      id: true,
      title: true,
      colorTag: true,
      eventDate: true,
      userId: true,
    },
  });
  return rows.map((r) => ({ ...r, eventDate: r.eventDate }));
}

export async function upsertEventNotification(data: {
  userId: string;
  eventId: string;
  triggerType: string;
  triggeredAt: Date;
}): Promise<{ created: boolean }> {
  const existing = await prisma.eventNotification.findUnique({
    where: {
      eventId_userId_triggerType: {
        eventId: data.eventId,
        userId: data.userId,
        triggerType: data.triggerType,
      },
    },
    select: { id: true },
  });

  await prisma.eventNotification.upsert({
    where: {
      eventId_userId_triggerType: {
        eventId: data.eventId,
        userId: data.userId,
        triggerType: data.triggerType,
      },
    },
    update: { triggeredAt: data.triggeredAt },
    create: {
      userId: data.userId,
      eventId: data.eventId,
      triggerType: data.triggerType,
      triggeredAt: data.triggeredAt,
      status: EventNotificationStatus.PENDING,
    },
  });

  return { created: !existing };
}

// ── Notification CRUD ─────────────────────────────────────────────────────────

export async function findPendingNotifications(
  userId: string,
): Promise<EventNotificationSummary[]> {
  const rows = await prisma.eventNotification.findMany({
    where: { userId, status: EventNotificationStatus.PENDING },
    include: {
      event: {
        select: {
          id: true,
          title: true,
          colorTag: true,
          eventDate: true,
          timeOfDay: true,
        },
      },
    },
    orderBy: { triggeredAt: 'desc' },
  });

  return rows.map((r) => ({
    id: r.id,
    triggerType: r.triggerType,
    triggeredAt: r.triggeredAt,
    event: {
      id: r.event.id,
      title: r.event.title,
      colorTag: r.event.colorTag,
      eventDate: toDateString(r.event.eventDate),
      timeOfDay: r.event.timeOfDay ?? null,
    },
  }));
}

export async function findNotificationByIdAndUserId(
  id: string,
  userId: string,
): Promise<EventNotificationSummary | null> {
  const row = await prisma.eventNotification.findFirst({
    where: { id, userId, status: EventNotificationStatus.PENDING },
    include: {
      event: {
        select: {
          id: true,
          title: true,
          colorTag: true,
          eventDate: true,
          timeOfDay: true,
        },
      },
    },
  });

  if (!row) return null;

  return {
    id: row.id,
    triggerType: row.triggerType,
    triggeredAt: row.triggeredAt,
    event: {
      id: row.event.id,
      title: row.event.title,
      colorTag: row.event.colorTag,
      eventDate: toDateString(row.event.eventDate),
      timeOfDay: row.event.timeOfDay ?? null,
    },
  };
}

export async function dismissNotification(id: string, userId: string): Promise<void> {
  const result = await prisma.eventNotification.updateMany({
    where: { id, userId, status: EventNotificationStatus.PENDING },
    data: { status: EventNotificationStatus.DISMISSED, dismissedAt: new Date() },
  });
  if (result.count === 0) throw new Error('NOTIFICATION_NOT_FOUND');
}

export async function deletePendingNotificationsForEvent(eventId: string): Promise<void> {
  await prisma.eventNotification.deleteMany({ where: { eventId } });
}

export async function deletePendingForPastEvents(userId: string): Promise<void> {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  await prisma.eventNotification.deleteMany({
    where: {
      userId,
      status: EventNotificationStatus.PENDING,
      event: {
        eventDate: { lt: today },
      },
    },
  });
}
