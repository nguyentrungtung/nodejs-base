import { verifyToken } from '../../common/utils/jwt.util';

export function verifyAccessToken(token: string) {
  return verifyToken(token);
}

export function getCurrentUserId(token: string): string {
  return verifyToken(token).sub;
}
