import { prisma } from '@common/db/prisma';
import { jobDispatcher } from '@common/queue';
import { QUEUES } from '@common/queue/queue-registry';
import { logger } from '@common/logger/logger';
import { schedulerRegistry } from '../scheduler-registry';

export async function generateNightlyReport(): Promise<void> {
  try {
    const now = new Date();

    const [activeUsers, newUsers24h, failedMailJobs, failedNotifJobs] = await Promise.all([
      prisma.user.count({ where: { status: 'active', deletedAt: null } }),
      prisma.user.count({ where: { createdAt: { gte: new Date(now.getTime() - 24 * 60 * 60 * 1000) } } }),
      jobDispatcher.getQueueStats(QUEUES.MAIL).then((s) => s.failed),
      jobDispatcher.getQueueStats(QUEUES.NOTIFICATION).then((s) => s.failed),
    ]);

    const payload = {
      activeUsers,
      newUsers24h,
      failedJobCount: failedMailJobs + failedNotifJobs,
      generatedAt: now.toISOString(),
    };

    await prisma.jobReport.create({
      data: {
        reportType: 'nightly',
        reportDate: now,
        payload,
        generatedBy: 'system',
      },
    });

    logger.info({ payload }, 'Nightly report generated');
    await schedulerRegistry.recordRun('nightly-report', true);
  } catch (err) {
    logger.error({ err }, 'Nightly report failed');
    await schedulerRegistry.recordRun('nightly-report', false, (err as Error).message);
    throw err;
  }
}
