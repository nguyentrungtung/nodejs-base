import { prisma } from '@common/db/prisma';
import { getSetting } from '../settings';
import { logger } from '@common/logger/logger';

export async function processNotificationCleanup(): Promise<{ deletedCount: number }> {
  let retentionDays = 90;
  try {
    const setting = await getSetting('notification.retention_days');
    const parsed = parseInt(String(setting.value ?? '90'), 10);
    if (Number.isFinite(parsed) && parsed > 0) retentionDays = parsed;
  } catch {
    // use default
  }

  const cutoff = new Date(Date.now() - retentionDays * 86_400_000);
  const result = await prisma.notification.deleteMany({
    where: { createdAt: { lt: cutoff } },
  });

  logger.info({ deletedCount: result.count, retentionDays, cutoff }, 'Notification cleanup complete');
  return { deletedCount: result.count };
}
