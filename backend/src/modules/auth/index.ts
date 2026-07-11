import { verifyToken } from '../../common/utils/jwt.util';
import { authRepository } from './auth.repository';

export function verifyAccessToken(token: string) {
  return verifyToken(token);
}

export function getCurrentUserId(token: string): string {
  return verifyToken(token).sub;
}

export async function revokeExpiredTokens(before: Date): Promise<number> {
  return authRepository.deleteExpiredAndRevokedRefreshTokens(before);
}

export { totpService } from './totp/totp.service';
