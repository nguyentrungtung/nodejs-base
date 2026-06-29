// Pure TypeScript service — no Express, no Prisma imports
import { NotFoundException } from '@common/exception/not-found.exception';
import { ErrorCode } from '@common/constants/error-code.constant';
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
  await repo.softDelete(id);
}

// ── Notifications ─────────────────────────────────────────────────────────────

export async function getPendingNotifications(
  userId: string,
): Promise<EventNotificationSummary[]> {
  return repo.findPendingNotifications(userId);
}

export async function dismissNotification(id: string, userId: string): Promise<void> {
  const pending = await repo.findPendingNotifications(userId);
  const exists = pending.some((n) => n.id === id);
  if (!exists) {
    throw new NotFoundException('Notification not found', {
      code: ErrorCode.NOTIFICATION_NOT_FOUND,
    });
  }
  await repo.dismissNotification(id, userId);
}

// ── Notification Settings ─────────────────────────────────────────────────────

export async function getNotificationSettings(
  userId: string,
): Promise<EventNotificationSettingDto> {
  const setting = await repo.getNotificationSetting(userId);
  if (!setting) {
    // Return defaults when no row has been created yet
    return { advanceDays: 3, isEnabled: true };
  }
  return setting;
}

export async function updateNotificationSettings(
  userId: string,
  dto: UpdateNotificationSettingDto,
): Promise<EventNotificationSettingDto> {
  return repo.upsertNotificationSetting(userId, dto);
}
