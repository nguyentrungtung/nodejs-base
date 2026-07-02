import { prisma } from '@common/db/prisma';
import { jobDispatcher } from '@common/queue';
import { QUEUES } from '@common/queue/queue-registry';
import { logger } from '@common/logger/logger';
import { schedulerRegistry } from '../scheduler-registry';

const VERIFICATION_GRACE_DAYS = 7;
const INACTIVITY_THRESHOLD_DAYS = 180;
const BATCH_SIZE = 100;

export async function evaluateUserLifecycle(): Promise<void> {
  try {
    const now = new Date();
    const graceCutoff = new Date(now.getTime() - VERIFICATION_GRACE_DAYS * 24 * 60 * 60 * 1000);
    const inactivityCutoff = new Date(now.getTime() - INACTIVITY_THRESHOLD_DAYS * 24 * 60 * 60 * 1000);

    let page = 0;
    let deactivatedCount = 0;

    while (true) {
      const users = await prisma.user.findMany({
        where: { status: 'active', deletedAt: null },
        take: BATCH_SIZE,
        skip: page * BATCH_SIZE,
        select: { id: true, emailVerified: true, createdAt: true, lastLoginAt: true, status: true },
      });

      if (users.length === 0) break;

      for (const user of users) {
        const unverifiedTooLong = !user.emailVerified && user.createdAt < graceCutoff;
        const tooLongInactive = user.lastLoginAt != null && user.lastLoginAt < inactivityCutoff;

        if (unverifiedTooLong || tooLongInactive) {
          await prisma.user.update({ where: { id: user.id }, data: { status: 'inactive' } });
          await jobDispatcher.enqueue(QUEUES.NOTIFICATION, 'notification.account-deactivated', { userId: user.id });
          deactivatedCount++;
        }
      }

      if (users.length < BATCH_SIZE) break;
      page++;
    }

    logger.info({ deactivatedCount }, 'User lifecycle evaluation complete');
    await schedulerRegistry.recordRun('user-lifecycle', true);
  } catch (err) {
    logger.error({ err }, 'User lifecycle evaluation failed');
    await schedulerRegistry.recordRun('user-lifecycle', false, (err as Error).message);
    throw err;
  }
}
