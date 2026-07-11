import * as broadcastRepo from './broadcast.repository';
import { dispatch } from './notification.service';
import { getAllActiveUsers, getUsersByRoleId } from '../user';
import { logger } from '@common/logger/logger';
import type { NotificationChannel } from './notification.types';

const BATCH_SIZE = 100;

export async function processBroadcastJob(data: { broadcastId: string }): Promise<void> {
  const { broadcastId } = data;

  const broadcast = await broadcastRepo.findById(broadcastId);
  if (!broadcast) {
    logger.error({ broadcastId }, 'Broadcast not found');
    return;
  }

  try {
    await broadcastRepo.updateStatus(broadcastId, 'running', { startedAt: new Date() });

    const users =
      broadcast.targetScope === 'role' && broadcast.targetRoleId
        ? await getUsersByRoleId(broadcast.targetRoleId)
        : await getAllActiveUsers();

    await broadcastRepo.setRecipientCount(broadcastId, users.length);

    const channels = broadcast.channels as NotificationChannel[];

    for (let i = 0; i < users.length; i += BATCH_SIZE) {
      const batch = users.slice(i, i + BATCH_SIZE);
      await Promise.all(
        batch.map((u) =>
          dispatch({
            userId: u.id,
            type: broadcast.type,
            title: broadcast.title,
            body: broadcast.body,
            channels,
          }).catch((err) => {
            logger.error({ err, userId: u.id, broadcastId }, 'Failed to dispatch broadcast notification');
          }),
        ),
      );
      await broadcastRepo.incrementSentCount(broadcastId, batch.length);
    }

    await broadcastRepo.updateStatus(broadcastId, 'done', { completedAt: new Date() });
    logger.info({ broadcastId, recipientCount: users.length }, 'Broadcast complete');
  } catch (err) {
    logger.error({ err, broadcastId }, 'Broadcast job failed');
    await broadcastRepo.updateStatus(broadcastId, 'failed', { completedAt: new Date() });
  }
}
