import * as notifRepo from './notification.repository';
import { DispatchNotificationDto, ChannelHandler, NotificationChannel } from './notification.types';
import { PaginationQuery } from '@common/utils/pagination.util';
import { EmailChannelHandler } from './channels/email.channel';
import { InAppChannelHandler } from './channels/inapp.channel';
import { PushChannelHandler } from './channels/push.channel';
import { SmsChannelHandler } from './channels/sms.channel';
import { sseManager } from './sse-manager';
import { logger } from '@common/logger/logger';

const channelHandlers: Record<NotificationChannel, ChannelHandler> = {
  email: new EmailChannelHandler(),
  inapp: new InAppChannelHandler(),
  push: new PushChannelHandler(),
  sms: new SmsChannelHandler(),
};

export async function dispatch(dto: DispatchNotificationDto): Promise<void> {
  for (const channel of dto.channels) {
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
    } catch (err) {
      logger.error({ err, channel, type: dto.type }, 'Channel handler failed');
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
