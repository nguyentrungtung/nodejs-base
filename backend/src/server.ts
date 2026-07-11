import 'dotenv/config';
import http from 'http';
import { createApp } from './app';
import { config } from './config/env.config';
import { logger } from './common/logger/logger';
import { prisma } from './common/db/prisma';
import { redis } from './common/cache/redis';
import { closeAllWorkers } from './common/queue/worker';
import { tempFileStore } from './common/storage/temp-file';
import { registerOAuthStrategies } from './modules/auth/oauth/oauth-strategy-loader';
import { eventBus } from './common/events/mitt-event-bus';

async function bootstrap(): Promise<void> {
  const app = createApp();
  const server = http.createServer(app);

  // Populated after BullMQ scheduler is registered; called on graceful shutdown
  let schedulerCleanup: (() => Promise<void>) | null = null;

  // Register OAuth strategies from DB settings (with env var fallback)
  try {
    await registerOAuthStrategies();
    logger.info('OAuth strategies registered');
  } catch (err) {
    logger.warn({ err }, 'Could not register OAuth strategies — credentials may not be configured');
  }

  // Initialize FCM for push notifications
  try {
    const { initFcmApp } = await import('./modules/notification/channels/fcm-client');
    await initFcmApp();
  } catch (err) {
    logger.warn({ err }, 'Could not initialize FCM app');
  }

  // Hot-reload OAuth strategies when admin updates credentials
  eventBus.on('setting.updated', ({ key }) => {
    if (key.startsWith('oauth.')) {
      registerOAuthStrategies().catch((err) => {
        logger.error({ err, key }, 'Failed to reload OAuth strategies after setting update');
      });
    }
  });

  // Start listening
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(config.port, resolve);
  });

  logger.info(`Server listening on port ${config.port} (${config.env})`);

  // Register BullMQ workers
  if (config.queue.driver !== 'memory') {
    try {
      const { registerUserExportWorker } = await import('./modules/user/user.jobs');
      registerUserExportWorker();
      logger.info('User export worker registered');
    } catch (err) {
      logger.warn({ err }, 'Could not register user export worker');
    }

    try {
      const { registerEventCalendarScheduler, closeEventCalendarScheduler } = await import('./jobs/scheduler');
      await registerEventCalendarScheduler();
      // Expose cleanup for graceful shutdown
      schedulerCleanup = closeEventCalendarScheduler;
    } catch (err) {
      logger.warn({ err }, 'Could not register event calendar scheduler');
    }
  }

  // Hourly cleanup of expired temp export files
  setInterval(() => {
    try {
      tempFileStore.purgeExpired(3600);
    } catch {
      // ignore cleanup errors
    }
  }, 60 * 60 * 1000);

  // Graceful shutdown
  const shutdown = async (signal: string) => {
    logger.info(`${signal} received, starting graceful shutdown...`);

    server.close(async () => {
      logger.info('HTTP server closed');

      try {
        await closeAllWorkers();
        logger.info('Workers closed');

        if (schedulerCleanup) {
          await schedulerCleanup();
          logger.info('Event calendar scheduler queue closed');
        }

        await prisma.$disconnect();
        logger.info('Database disconnected');

        await redis.quit();
        logger.info('Redis disconnected');
      } catch (err) {
        logger.error({ err }, 'Error during shutdown');
      }

      process.exit(0);
    });

    // Force exit after 10 seconds
    setTimeout(() => {
      logger.error('Forced shutdown after timeout');
      process.exit(1);
    }, 10_000);
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

bootstrap().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
