import { prisma } from '@common/db/prisma';
import { logger } from '@common/logger/logger';
import { revokeExpiredTokens } from '../../modules/auth';
import { schedulerRegistry } from '../scheduler-registry';

export async function runMaintenanceCleanup(): Promise<void> {
  try {
    const now = new Date();

    const retentionSetting = await (prisma as any).setting.findUnique({
      where: { key: 'queue.maintenance.audit_log_retention_days' },
    });
    const auditRetentionDays = typeof retentionSetting?.value === 'number' ? retentionSetting.value : 90;
    const auditCutoff = new Date(now.getTime() - auditRetentionDays * 24 * 60 * 60 * 1000);

    const [deletedAuditLogs, deletedTokens, deletedLogs] = await Promise.all([
      prisma.auditLog.deleteMany({ where: { createdAt: { lt: auditCutoff } } }).catch(() => ({ count: 0 })),
      revokeExpiredTokens(now).catch(() => 0),
      schedulerRegistry.pruneExecutionLogs().catch(() => 0),
    ]);

    logger.info(
      {
        deletedAuditLogs: typeof deletedAuditLogs === 'object' ? deletedAuditLogs.count : 0,
        deletedTokens,
        deletedExecutionLogs: deletedLogs,
      },
      'Maintenance cleanup complete',
    );
    await schedulerRegistry.recordRun('maintenance-cleanup', true);
  } catch (err) {
    logger.error({ err }, 'Maintenance cleanup failed');
    await schedulerRegistry.recordRun('maintenance-cleanup', false, (err as Error).stack ?? (err as Error).message);
    throw err;
  }
}
