import { Request, Response } from 'express';
import { prisma } from '../../common/db/prisma';
import { redis } from '../../common/cache/redis';
import { success } from '../../common/utils/response.util';

export async function healthCheck(_req: Request, res: Response): Promise<void> {
  const startTime = Date.now();

  let dbStatus = 'ok';
  let cacheStatus = 'ok';

  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch {
    dbStatus = 'error';
  }

  try {
    await redis.ping();
  } catch {
    cacheStatus = 'error';
  }

  const status = dbStatus === 'ok' && cacheStatus === 'ok' ? 'ok' : 'degraded';
  const responseTime = Date.now() - startTime;

  res.status(200).json(
    success({
      status,
      database: dbStatus,
      cache: cacheStatus,
      uptime: process.uptime(),
      responseTime: `${responseTime}ms`,
      timestamp: new Date().toISOString(),
    })
  );
}
