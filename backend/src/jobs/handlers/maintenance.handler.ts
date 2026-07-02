import { prisma } from '@common/db/prisma';
import { logger } from '@common/logger/logger';
import { schedulerRegistry } from '../scheduler-registry';

export async function runMaintenanceCleanup(): Promise<void> {
  try {
    const now = new Date();
    const auditRetentionDays = 90;
    const auditCutoff = new Date(now.getTime() - auditRetentionDays * 24 * 60 * 60 * 1000);

    const [deletedAuditLogs, deletedTokens] = await Promise.all([
      prisma.auditLog.deleteMany({ where: { createdAt: { lt: auditCutoff } } }).catch(() => ({ count: 0 })),
      prisma.refreshToken
        .deleteMany({
          where: {
            OR: [{ expiresAt: { lt: now } }, { revokedAt: { not: null } }],
          },
        })
        .catch(() => ({ count: 0 })),
    ]);

    logger.info(
      { deletedAuditLogs: deletedAuditLogs.count, deletedTokens: deletedTokens.count },
      'Maintenance cleanup complete',
    );
    await schedulerRegistry.recordRun('maintenance-cleanup', true);
  } catch (err) {
    logger.error({ err }, 'Maintenance cleanup failed');
    await schedulerRegistry.recordRun('maintenance-cleanup', false, (err as Error).message);
    throw err;
  }
}
