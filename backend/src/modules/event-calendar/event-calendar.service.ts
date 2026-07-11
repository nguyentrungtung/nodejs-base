// Pure TypeScript service — no Express, no Prisma imports
import { differenceInCalendarDays } from 'date-fns';
import { NotFoundException } from '@common/exception/not-found.exception';
import { ErrorCode } from '@common/constants/error-code.constant';
import { eventBus } from '@common/events';
import * as repo from './event-calendar.repository';
import {
  CreateEventDto,
  EventDetail,
  EventNotificationSettingDto,
  EventNotificationSummary,
  EventSummary,
  UpdateEventDto,
  UpdateNotificationSettingDto,
} from './event-calendar.types';

// ── Events ────────────────────────────────────────────────────────────────────

export async function listEventsByMonth(
  userId: string,
  month: string,
): Promise<EventSummary[]> {
  const [yearStr, monthStr] = month.split('-') as [string, string];
  const year = parseInt(yearStr, 10);
  const monthNum = parseInt(monthStr, 10);
  return repo.findByMonth(userId, year, monthNum);
}

export async function getEvent(id: string, userId: string): Promise<EventDetail> {
  const event = await repo.findByIdAndUserId(id, userId);
  if (!event) {
    throw new NotFoundException('Event not found', { code: ErrorCode.EVENT_NOT_FOUND });
  }
  return event;
}

export async function createEvent(
  userId: string,
  dto: CreateEventDto,
): Promise<EventDetail> {
  return repo.create(userId, dto);
}

export async function updateEvent(
  id: string,
  userId: string,
  dto: UpdateEventDto,
): Promise<EventDetail> {
  // Verify ownership
  const existing = await repo.findByIdAndUserId(id, userId);
  if (!existing) {
    throw new NotFoundException('Event not found', { code: ErrorCode.EVENT_NOT_FOUND });
  }
  return repo.update(id, dto);
}

export async function deleteEvent(id: string, userId: string): Promise<void> {
  // Verify ownership
  const existing = await repo.findByIdAndUserId(id, userId);
  if (!existing) {
    throw new NotFoundException('Event not found', { code: ErrorCode.EVENT_NOT_FOUND });
  }
  // P34 delete pipeline: remove pending notifications before soft-deleting the event
  // (prevents ghost pending notifications from appearing after deletion)
  await repo.deletePendingNotificationsForEvent(id);
  await repo.softDelete(id);
}

// ── Notifications ─────────────────────────────────────────────────────────────

// Scans upcoming events for a single user and creates pending notification rows.
// Called on-demand when the user opens the app so delivery is immediate
// rather than waiting for the next midnight cron run.
async function scanNotificationsForUser(
  userId: string,
  advanceDays: number,
): Promise<void> {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const windowEnd = new Date(today);
  windowEnd.setDate(windowEnd.getDate() + advanceDays);
  windowEnd.setHours(23, 59, 59, 999);

  const upcomingEvents = await repo.findUpcomingEvents(userId, today, windowEnd);

  for (const event of upcomingEvents) {
    const eventDay = new Date(event.eventDate);
    eventDay.setHours(0, 0, 0, 0);
    const daysUntil = differenceInCalendarDays(eventDay, today);
    const triggerType = daysUntil === 0 ? 'day_of' : 'advance';
    const { created } = await repo.upsertEventNotification({
      userId,
      eventId: event.id,
      triggerType,
      triggeredAt: new Date(),
    });
    if (created) {
      eventBus.emit('event.notification.due', {
        userId,
        eventId: event.id,
        eventTitle: event.title,
        eventDate: event.eventDate.toISOString().split('T')[0]!,
        triggerType: triggerType as 'day_of' | 'advance',
      });
    }
  }

  await repo.deletePendingForPastEvents(userId);
}

export async function getPendingNotifications(
  userId: string,
): Promise<EventNotificationSummary[]> {
  // Deliver in-app on open: scan first, then return results (spec §Clarifications)
  const settings = await getNotificationSettings(userId);
  if (settings.isEnabled) {
    await scanNotificationsForUser(userId, settings.advanceDays);
  }
  return repo.findPendingNotifications(userId);
}

export async function dismissNotification(id: string, userId: string): Promise<void> {
  const notification = await repo.findNotificationByIdAndUserId(id, userId);
  if (!notification) {
    throw new NotFoundException('Notification not found', {
      code: ErrorCode.NOTIFICATION_NOT_FOUND,
    });
  }
  await repo.dismissNotification(id, userId);
}

// ── Notification Settings ─────────────────────────────────────────────────────

const DEFAULT_NOTIFICATION_SETTINGS: EventNotificationSettingDto = {
  advanceDays: 3,
  isEnabled: true,
};

export async function getNotificationSettings(
  userId: string,
): Promise<EventNotificationSettingDto> {
  const setting = await repo.getNotificationSetting(userId);
  if (!setting) {
    // Auto-persist defaults so the background scanner can find this user
    return repo.upsertNotificationSetting(userId, DEFAULT_NOTIFICATION_SETTINGS);
  }
  return setting;
}

export async function updateNotificationSettings(
  userId: string,
  dto: UpdateNotificationSettingDto,
): Promise<EventNotificationSettingDto> {
  return repo.upsertNotificationSetting(userId, dto);
}
