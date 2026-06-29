import type { Request } from 'express';
import type { JwtPayload } from './jwt.util';
import { UnauthorizedException } from '../exception/unauthorized.exception';

export function requireUser(req: Request): JwtPayload {
  if (!req.user) throw new UnauthorizedException('Authentication required');
  return req.user as unknown as JwtPayload;
}
