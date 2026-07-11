import * as notifRepo from './notification.repository';
import * as broadcastRepo from './broadcast.repository';
import { DispatchNotificationDto, ChannelHandler, NotificationChannel } from './notification.types';
import { PaginationQuery } from '@common/utils/pagination.util';
import { EmailChannelHandler } from './channels/email.channel';
import { InAppChannelHandler } from './channels/inapp.channel';
import { PushChannelHandler } from './channels/push.channel';
import { SmsChannelHandler } from './channels/sms.channel';
import { sseManager } from './sse-manager';
import { logger } from '@common/logger/logger';
import { getSetting } from '../settings';
import { jobDispatcher } from '@common/queue';
import { QUEUES } from '@common/queue/queue-registry';
import type { CreateBroadcastInput } from './notification.schema';

const channelHandlers: Record<NotificationChannel, ChannelHandler> = {
  email: new EmailChannelHandler(),
  inapp: new InAppChannelHandler(),
  push: new PushChannelHandler(),
  sms: new SmsChannelHandler(),
};

async function getDedupWindowHours(): Promise<number> {
  try {
    const setting = await getSetting('notification.dedup_window_hours');
    const parsed = parseInt(String(setting.value ?? '24'), 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 24;
  } catch {
    return 24;
  }
}

export async function dispatch(dto: DispatchNotificationDto): Promise<void> {
  const dedupWindowHours = dto.deduplicationKey ? await getDedupWindowHours() : 0;

  for (const channel of dto.channels) {
    const enabled = await notifRepo.isChannelEnabled(dto.userId, channel, dto.type);
    if (!enabled) {
      logger.debug({ userId: dto.userId, channel, type: dto.type }, 'Channel disabled by user preference, skipping');
      continue;
    }

    if (dto.deduplicationKey) {
      const isDuplicate = await notifRepo.findDuplicate({
        userId: dto.userId,
        type: dto.type,
        channel,
        deduplicationKey: dto.deduplicationKey,
        windowHours: dedupWindowHours,
      });
      if (isDuplicate) {
        logger.debug(
          { userId: dto.userId, channel, type: dto.type, deduplicationKey: dto.deduplicationKey },
          'Duplicate notification suppressed',
        );
        continue;
      }
    }

    const notification = await notifRepo.create({ ...dto, channel });

    if (channel === 'inapp') {
      sseManager.push(dto.userId, {
        id: notification.id,
        type: notification.type,
        title: notification.title,
        body: notification.body,
        createdAt: notification.createdAt,
      });
    }

    try {
      await channelHandlers[channel].send(dto);
      await notifRepo.setSentAt(notification.id);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      logger.error({ err, channel, type: dto.type }, 'Channel handler failed');
      await notifRepo.setErrorMessage(notification.id, msg).catch(() => {});
    }
  }
}

export async function listNotifications(userId: string, pagination: PaginationQuery) {
  return notifRepo.findByUserId(userId, pagination);
}

export async function markRead(id: string, userId: string): Promise<void> {
  await notifRepo.markAsRead(id, userId);
}

export async function markAllRead(userId: string): Promise<void> {
  await notifRepo.markAllAsRead(userId);
}

export async function getUnreadCount(userId: string): Promise<number> {
  return notifRepo.countUnread(userId);
}

export async function listPreferences(userId: string) {
  return notifRepo.listPreferencesByUser(userId);
}

export async function updatePreferences(
  userId: string,
  preferences: Array<{ channel: string; type: string; enabled: boolean }>,
) {
  return Promise.all(
    preferences.map((p) => notifRepo.upsertPreference(userId, p.channel, p.type, p.enabled)),
  );
}

export async function createBroadcast(
  dto: CreateBroadcastInput,
  createdBy: string,
): Promise<broadcastRepo.BroadcastSummary> {
  const broadcast = await broadcastRepo.createBroadcast({ ...dto, createdBy });
  await jobDispatcher.enqueue(QUEUES.NOTIFICATION, 'notification.broadcast', { broadcastId: broadcast.id });
  return broadcast;
}

export async function getBroadcast(id: string): Promise<broadcastRepo.BroadcastSummary | null> {
  return broadcastRepo.findById(id);
}
