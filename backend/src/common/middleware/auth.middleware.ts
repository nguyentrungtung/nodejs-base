import { Request, Response, NextFunction } from 'express';
import { redis } from '../cache/redis';
import { verifyToken } from '../utils/jwt.util';
import { UnauthorizedException } from '../exception/unauthorized.exception';
import { REDIS_BLACKLIST_KEY_PREFIX, BEARER_PREFIX } from '../constants/security.constant';
import { ErrorCode } from '../constants/error-code.constant';

export async function authMiddleware(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith(BEARER_PREFIX)) {
      throw new UnauthorizedException('Missing or invalid Authorization header');
    }

    const token = authHeader.slice(BEARER_PREFIX.length);
    const payload = verifyToken(token);

    // Check if token jti is blacklisted in Redis
    const blacklistKey = `${REDIS_BLACKLIST_KEY_PREFIX}${payload.jti}`;
    const isBlacklisted = await redis.get(blacklistKey);

    if (isBlacklisted) {
      throw new UnauthorizedException('Token has been revoked', { code: ErrorCode.TOKEN_REVOKED });
    }

    req.user = payload;
    next();
  } catch (error) {
    if (error instanceof UnauthorizedException) {
      return next(error);
    }
    // JWT verification errors
    const message =
      error instanceof Error && error.name === 'TokenExpiredError'
        ? 'Token has expired'
        : 'Invalid token';
    const code =
      error instanceof Error && error.name === 'TokenExpiredError'
        ? ErrorCode.TOKEN_EXPIRED
        : ErrorCode.TOKEN_INVALID;
    next(new UnauthorizedException(message, { code }));
  }
}
