import { ChannelHandler, DispatchNotificationDto } from '../notification.types';
import { logger } from '@common/logger/logger';
import { getFcmApp } from './fcm-client';
import * as deviceTokenRepo from '../device-token.repository';
import { getMessaging } from 'firebase-admin/messaging';

export class PushChannelHandler implements ChannelHandler {
  async send(dto: DispatchNotificationDto): Promise<void> {
    const app = getFcmApp();
    if (!app) {
      logger.warn({ userId: dto.userId }, 'FCM not initialized, skipping push notification');
      return;
    }

    const tokenRecords = await deviceTokenRepo.findTokensByUserId(dto.userId);
    if (tokenRecords.length === 0) {
      logger.debug({ userId: dto.userId }, 'No device tokens registered for user');
      return;
    }

    const tokens = tokenRecords.map((t) => t.token);

    const dataPayload = dto.payload
      ? Object.fromEntries(Object.entries(dto.payload).map(([k, v]) => [k, String(v)]))
      : undefined;

    const response = await getMessaging(app).sendEachForMulticast({
      tokens,
      notification: { title: dto.title, body: dto.body },
      ...(dataPayload ? { data: dataPayload } : {}),
    });

    const invalidTokens: string[] = [];
    response.responses.forEach((resp: { success: boolean; error?: { code: string } }, idx: number) => {
      if (!resp.success && resp.error) {
        const code = resp.error.code;
        if (
          code === 'messaging/invalid-registration-token' ||
          code === 'messaging/registration-token-not-registered'
        ) {
          invalidTokens.push(tokens[idx]!);
        }
      }
    });

    if (invalidTokens.length > 0) {
      await Promise.allSettled(invalidTokens.map((t) => deviceTokenRepo.deleteByToken(t)));
      logger.info({ count: invalidTokens.length }, 'Removed invalid FCM tokens');
    }

    logger.info(
      { userId: dto.userId, successCount: response.successCount, failureCount: response.failureCount },
      'Push notification sent',
    );
  }
}
