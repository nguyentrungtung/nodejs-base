import { prisma } from '@common/db/prisma';
import { jobDispatcher } from '@common/queue';
import { QUEUES } from '@common/queue/queue-registry';
import { logger } from '@common/logger/logger';
import { deactivateUser } from '../../modules/user';
import { schedulerRegistry } from '../scheduler-registry';

const BATCH_SIZE = 100;

export async function evaluateUserLifecycle(): Promise<void> {
  try {
    const now = new Date();

    const [graceSetting, inactivitySetting] = await Promise.all([
      (prisma as any).setting.findUnique({ where: { key: 'queue.lifecycle.verification_grace_days' } }),
      (prisma as any).setting.findUnique({ where: { key: 'queue.lifecycle.inactivity_threshold_days' } }),
    ]);
    const graceDays = typeof graceSetting?.value === 'number' ? graceSetting.value : 7;
    const inactivityDays = typeof inactivitySetting?.value === 'number' ? inactivitySetting.value : 180;

    const graceCutoff = new Date(now.getTime() - graceDays * 24 * 60 * 60 * 1000);
    const inactivityCutoff = new Date(now.getTime() - inactivityDays * 24 * 60 * 60 * 1000);

    let page = 0;
    let deactivatedCount = 0;

    while (true) {
      const users = await prisma.user.findMany({
        where: { status: 'active', deletedAt: null },
        take: BATCH_SIZE,
        skip: page * BATCH_SIZE,
        select: { id: true, emailVerified: true, createdAt: true, lastLoginAt: true },
      });

      if (users.length === 0) break;

      for (const user of users) {
        const unverifiedTooLong = !user.emailVerified && user.createdAt < graceCutoff;
        const tooLongInactive = user.lastLoginAt != null && user.lastLoginAt < inactivityCutoff;

        if (unverifiedTooLong || tooLongInactive) {
          await deactivateUser(user.id, 'system');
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
