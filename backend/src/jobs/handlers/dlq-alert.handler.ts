import { prisma } from '@common/db/prisma';
import { jobDispatcher } from '@common/queue';
import { QUEUES } from '@common/queue/queue-registry';
import { logger } from '@common/logger/logger';
import { schedulerRegistry } from '../scheduler-registry';

interface AlertState {
  alerted: boolean;
  alertedAt: string | null;
}

export async function checkDlqAlert(): Promise<void> {
  try {
    const [thresholdSetting, recipientsSetting] = await Promise.all([
      (prisma as any).setting.findUnique({ where: { key: 'queue.alert.dlq_threshold' } }),
      (prisma as any).setting.findUnique({ where: { key: 'queue.alert.recipients' } }),
    ]);

    const threshold: number = typeof thresholdSetting?.value === 'number' ? thresholdSetting.value : 10;
    const recipients: string[] = Array.isArray(recipientsSetting?.value) ? recipientsSetting.value : [];

    const queueNames = Object.values(QUEUES);
    const stats = await Promise.all(queueNames.map((name) => jobDispatcher.getQueueStats(name)));

    for (let i = 0; i < queueNames.length; i++) {
      const queueName = queueNames[i];
      const { failed } = stats[i]!;

      const stateKey = `queue.alert.state.${queueName}`;
      const stateSetting = await (prisma as any).setting.findUnique({ where: { key: stateKey } });
      const alertState: AlertState =
        stateSetting?.value && typeof stateSetting.value === 'object'
          ? (stateSetting.value as AlertState)
          : { alerted: false, alertedAt: null };

      if (failed >= threshold && !alertState.alerted) {
        logger.warn({ queueName, failed, threshold }, 'DLQ threshold exceeded — sending alert');

        if (recipients.length > 0) {
          await jobDispatcher.enqueue(QUEUES.MAIL, 'mail.send', {
            to: recipients,
            subject: `[Alert] Queue ${queueName} has ${failed} failed jobs`,
            template: 'dlq-alert',
            params: { queueName, failedCount: failed, threshold },
          });
        }

        await (prisma as any).setting.upsert({
          where: { key: stateKey },
          update: { value: { alerted: true, alertedAt: new Date().toISOString() } },
          create: {
            key: stateKey,
            value: { alerted: true, alertedAt: new Date().toISOString() },
            type: 'json',
            group: 'queue',
            isPublic: false,
          },
        });
      } else if (failed < threshold && alertState.alerted) {
        // Reset alert state when queue drains below threshold
        await (prisma as any).setting.upsert({
          where: { key: stateKey },
          update: { value: { alerted: false, alertedAt: null } },
          create: {
            key: stateKey,
            value: { alerted: false, alertedAt: null },
            type: 'json',
            group: 'queue',
            isPublic: false,
          },
        });
        logger.info({ queueName, failed }, 'DLQ alert state reset — queue drained below threshold');
      }
    }

    await schedulerRegistry.recordRun('dlq-alert', true);
  } catch (err) {
    logger.error({ err }, 'DLQ alert check failed');
    await schedulerRegistry.recordRun('dlq-alert', false, (err as Error).stack ?? (err as Error).message);
    throw err;
  }
}
