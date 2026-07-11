import rateLimit from 'express-rate-limit';
import { RedisStore } from 'rate-limit-redis';
import { redis } from '../cache/redis';
import { config } from '../../config/env.config';
import { fail } from '../utils/response.util';
import { ErrorCode } from '../constants/error-code.constant';

function createStore(prefix: string) {
  return new RedisStore({
    // @ts-ignore — sendCommand is the ioredis interface
    sendCommand: (...args: string[]) => redis.call(...args),
    prefix: `rl:${prefix}:`,
  });
}

export const authRateLimit = rateLimit({
  windowMs: config.rateLimit.auth.windowMs,
  max: config.rateLimit.auth.max,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true, // only count failed attempts (4xx/5xx) — prevents locking out legitimate users
  store: createStore('auth'),
  handler: (_req, res, _next, options) => {
    res.status(options.statusCode).json(
      fail(ErrorCode.RATE_LIMIT_EXCEEDED, 'Too many requests, please try again later')
    );
  },
});

export const publicRateLimit = rateLimit({
  windowMs: config.rateLimit.public.windowMs,
  max: config.rateLimit.public.max,
  standardHeaders: true,
  legacyHeaders: false,
  store: createStore('public'),
  handler: (_req, res, _next, options) => {
    res.status(options.statusCode).json(
      fail(ErrorCode.RATE_LIMIT_EXCEEDED, 'Too many requests, please try again later')
    );
  },
});

export const authenticatedRateLimit = rateLimit({
  windowMs: config.rateLimit.authenticated.windowMs,
  max: config.rateLimit.authenticated.max,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => ((req.user as { sub?: string } | undefined)?.sub ?? req.ip ?? 'anonymous'),
  store: createStore('api'),
  handler: (_req, res, _next, options) => {
    res.status(options.statusCode).json(
      fail(ErrorCode.RATE_LIMIT_EXCEEDED, 'Too many requests, please try again later')
    );
  },
});
