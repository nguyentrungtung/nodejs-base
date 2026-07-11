import { prisma } from '@common/db/prisma';
import { jobDispatcher } from '@common/queue';
import { QUEUES } from '@common/queue/queue-registry';
import { logger } from '@common/logger/logger';
import { getUpcomingEventsCount } from '../../modules/event-calendar';
import { schedulerRegistry } from '../scheduler-registry';

export async function generateNightlyReport(): Promise<void> {
  try {
    const now = new Date();
    const startMs = Date.now();

    const [activeUsers, newUsers24h, eventsNext7Days, failedMailJobs, failedNotifJobs] = await Promise.all([
      prisma.user.count({ where: { status: 'active', deletedAt: null } }),
      prisma.user.count({ where: { createdAt: { gte: new Date(now.getTime() - 24 * 60 * 60 * 1000) } } }),
      getUpcomingEventsCount(7),
      jobDispatcher.getQueueStats(QUEUES.MAIL).then((s) => s.failed),
      jobDispatcher.getQueueStats(QUEUES.NOTIFICATION).then((s) => s.failed),
    ]);

    const payload = {
      activeUsers,
      newUsers24h,
      eventsNext7Days,
      failedJobCount: failedMailJobs + failedNotifJobs,
      generatedDurationMs: Date.now() - startMs,
    };

    await prisma.jobReport.create({
      data: {
        reportType: 'nightly-summary',
        reportDate: now,
        payload,
        generatedBy: 'scheduled',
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
