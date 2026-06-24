import Redis from 'ioredis';
import { config } from '../../config/env.config';

let redisInstance: Redis | null = null;

function createRedisClient(): Redis {
  const client = new Redis(config.redis.url, {
    lazyConnect: true,
    maxRetriesPerRequest: 3,
    enableReadyCheck: true,
  });

  client.on('error', (err) => {
    // Don't crash on redis connection errors
    console.error('[Redis] Connection error:', err.message);
  });

  client.on('connect', () => {
    if (process.env['NODE_ENV'] !== 'test') {
      console.log('[Redis] Connected');
    }
  });

  return client;
}

export function getRedis(): Redis {
  if (!redisInstance) {
    redisInstance = createRedisClient();
  }
  return redisInstance;
}

export const redis = getRedis();
