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

// BullMQ Workers use blocking commands (BLPOP) — must have maxRetriesPerRequest: null
// and enableReadyCheck: false. Never share this connection with regular Redis usage.
export function createBullMQConnection(): Redis {
  return new Redis(config.redis.url, {
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
  });
}

// Pass connection options (not a Redis instance) to avoid ioredis version type mismatch
// between the project's ioredis and BullMQ's bundled ioredis.
export function getBullMQConnectionOpts(): { url: string; maxRetriesPerRequest: null; enableReadyCheck: false } {
  return {
    url: config.redis.url,
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
  };
}
