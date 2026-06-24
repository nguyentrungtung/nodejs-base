import 'dotenv/config';
import http from 'http';
import { createApp } from './app';
import { config } from './config/env.config';
import { logger } from './common/logger/logger';
import { prisma } from './common/db/prisma';
import { redis } from './common/cache/redis';

async function bootstrap(): Promise<void> {
  const app = createApp();
  const server = http.createServer(app);

  // Start listening
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(config.port, resolve);
  });

  logger.info(`Server listening on port ${config.port} (${config.env})`);

  // Graceful shutdown
  const shutdown = async (signal: string) => {
    logger.info(`${signal} received, starting graceful shutdown...`);

    server.close(async () => {
      logger.info('HTTP server closed');

      try {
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
