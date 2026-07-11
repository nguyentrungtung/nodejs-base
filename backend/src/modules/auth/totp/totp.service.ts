import { generateSecret, generateURI, verifySync } from 'otplib';
import QRCode from 'qrcode';
import { randomBytes, createHash } from 'crypto';
import { redis } from '../../../common/cache/redis';
import { encryptSecret, decryptSecret } from '../../../common/utils/totp-encrypt.util';
import { totpRepository } from './totp.repository';
import {
  UnauthorizedException,
  NotFoundException,
  ConflictException,
} from '../../../common/exception';
import { ErrorCode } from '../../../common/constants/error-code.constant';
import type {
  TotpSetupResult,
  TotpConfirmResult,
  TotpStatusResult,
  MfaChallengePayload,
  SetupChallengePayload,
} from './totp.types';

const CHALLENGE_TTL = 300; // 5 minutes
const MAX_CHALLENGE_ATTEMPTS = 5;
const BACKUP_CODE_COUNT = 10;
const APP_NAME = 'MyApp';

const challengeKey = (token: string) => `totp:challenge:${token}`;
const setupKey = (token: string) => `totp:setup:${token}`;

function generateChallengeToken(): string {
  return randomBytes(24).toString('hex');
}

function hashBackupCode(plain: string): string {
  return createHash('sha256').update(plain).digest('hex');
}

function generateBackupCode(): string {
  const part = () => randomBytes(3).toString('hex').toUpperCase().slice(0, 5);
  return `${part()}-${part()}`;
}

function checkTotp(token: string, secret: string): boolean {
  const result = verifySync({ token, secret });
  return result.valid;
}

async function getSecuritySetting<T>(key: string, fallback: T): Promise<T> {
  try {
    const { findByKey } = require('../../settings/settings.repository') as typeof import('../../settings/settings.repository');
    const setting = await findByKey(key);
    return setting ? (setting.value as T) : fallback;
  } catch {
    return fallback;
  }
}

export const totpService = {
  async initSetup(userId: string, userEmail: string): Promise<TotpSetupResult> {
    const existing = await totpRepository.findSecretByUserId(userId);
    if (existing?.enabled) {
      throw new ConflictException('2FA is already enabled', { code: ErrorCode.TOTP_ALREADY_ENABLED });
    }

    const secret = generateSecret();
    const encryptedSecret = encryptSecret(secret);
    await totpRepository.upsertSecret(userId, encryptedSecret);

    const otpauthUrl = generateURI({ issuer: APP_NAME, label: userEmail, secret });
    const qrCodeDataUrl = await QRCode.toDataURL(otpauthUrl);

    const setupToken = generateChallengeToken();
    const payload: SetupChallengePayload = { userId, secret };
    await redis.set(setupKey(setupToken), JSON.stringify(payload), 'EX', CHALLENGE_TTL);

    return { secret, qrCodeDataUrl, setupToken };
  },

  async confirmSetup(setupToken: string, totpCode: string): Promise<TotpConfirmResult> {
    const raw = await redis.get(setupKey(setupToken));
    if (!raw) {
      throw new UnauthorizedException('Setup token expired or invalid', { code: ErrorCode.TOKEN_EXPIRED });
    }

    const { userId, secret } = JSON.parse(raw) as SetupChallengePayload;

    if (!checkTotp(totpCode, secret)) {
      throw new UnauthorizedException('Invalid TOTP code', { code: ErrorCode.TOTP_INVALID });
    }

    await totpRepository.enableSecret(userId);
    await redis.del(setupKey(setupToken));

    const plainCodes = Array.from({ length: BACKUP_CODE_COUNT }, generateBackupCode);
    const codeHashes = plainCodes.map(hashBackupCode);

    const totpRecord = await totpRepository.findSecretByUserId(userId);
    if (totpRecord) {
      await totpRepository.deleteBackupCodes(totpRecord.id);
      await totpRepository.createBackupCodes(totpRecord.id, userId, codeHashes);
    }

    try {
      await require('../../audit/index').auditLog('auth.2fa_enabled', { actorId: userId, entityType: 'User', entityId: userId });
    } catch {}

    return { backupCodes: plainCodes };
  },

  async disable(userId: string): Promise<void> {
    const existing = await totpRepository.findSecretByUserId(userId);
    if (!existing?.enabled) {
      throw new NotFoundException('2FA is not enabled for this account');
    }
    await totpRepository.deleteBackupCodes(existing.id);
    await totpRepository.deleteSecret(userId);
    try {
      await require('../../audit/index').auditLog('auth.2fa_disabled', { actorId: userId, entityType: 'User', entityId: userId });
    } catch {}
  },

  async getStatus(userId: string): Promise<TotpStatusResult> {
    const record = await totpRepository.findSecretByUserId(userId);
    return {
      enabled: record?.enabled ?? false,
      enabledAt: record?.enabledAt ?? null,
    };
  },

  async regenerateBackupCodes(userId: string, totpCode: string): Promise<TotpConfirmResult> {
    const record = await totpRepository.findSecretByUserId(userId);
    if (!record?.enabled) {
      throw new NotFoundException('2FA is not enabled for this account');
    }

    const secret = decryptSecret(record.secret);
    if (!checkTotp(totpCode, secret)) {
      throw new UnauthorizedException('Invalid TOTP code', { code: ErrorCode.TOTP_INVALID });
    }

    const plainCodes = Array.from({ length: BACKUP_CODE_COUNT }, generateBackupCode);
    const codeHashes = plainCodes.map(hashBackupCode);

    await totpRepository.deleteBackupCodes(record.id);
    await totpRepository.createBackupCodes(record.id, userId, codeHashes);

    try {
      await require('../../audit/index').auditLog('auth.2fa_backup_codes_regenerated', { actorId: userId, entityType: 'User', entityId: userId });
    } catch {}

    return { backupCodes: plainCodes };
  },

  async createMfaChallenge(userId: string): Promise<string> {
    const challengeToken = generateChallengeToken();
    const payload: MfaChallengePayload = { userId, attempts: 0 };
    await redis.set(challengeKey(challengeToken), JSON.stringify(payload), 'EX', CHALLENGE_TTL);
    return challengeToken;
  },

  async verifyMfaChallenge(challengeToken: string, totpCode: string): Promise<string> {
    const raw = await redis.get(challengeKey(challengeToken));
    if (!raw) {
      throw new UnauthorizedException('Challenge token expired or invalid', { code: ErrorCode.TOKEN_EXPIRED });
    }

    const payload = JSON.parse(raw) as MfaChallengePayload;

    if (payload.attempts >= MAX_CHALLENGE_ATTEMPTS) {
      await redis.del(challengeKey(challengeToken));
      throw new UnauthorizedException('Too many failed attempts. Please login again.', {
        code: ErrorCode.TOTP_TOO_MANY_ATTEMPTS,
      });
    }

    const record = await totpRepository.findSecretByUserId(payload.userId);
    if (!record?.enabled) {
      throw new UnauthorizedException('2FA is not enabled', { code: ErrorCode.TOTP_INVALID });
    }

    const secret = decryptSecret(record.secret);
    const isValidTotp = checkTotp(totpCode, secret);

    if (!isValidTotp) {
      const codeHash = hashBackupCode(totpCode);
      const backupCode = await totpRepository.findUnusedBackupCode(payload.userId, codeHash);
      if (!backupCode) {
        payload.attempts += 1;
        await redis.set(challengeKey(challengeToken), JSON.stringify(payload), 'EX', CHALLENGE_TTL);
        throw new UnauthorizedException('Invalid TOTP code', { code: ErrorCode.TOTP_INVALID });
      }
      await totpRepository.markBackupCodeUsed(backupCode.id);
      try {
        await require('../../audit/index').auditLog('auth.2fa_backup_code_used', { actorId: payload.userId, entityType: 'User', entityId: payload.userId });
      } catch {}
    }

    await redis.del(challengeKey(challengeToken));
    return payload.userId;
  },

  async adminDisable(userId: string): Promise<void> {
    const existing = await totpRepository.findSecretByUserId(userId);
    if (!existing) return;
    await totpRepository.deleteBackupCodes(existing.id);
    await totpRepository.deleteSecret(userId);
    try {
      await require('../../audit/index').auditLog('auth.2fa_admin_disabled', { actorId: null, entityType: 'User', entityId: userId });
    } catch {}
  },

  async recordAndCheckLockout(userId: string, ipAddress: string, success: boolean): Promise<boolean> {
    await totpRepository.recordLoginAttempt(userId, ipAddress, success);

    if (success) {
      await totpRepository.clearUserLock(userId);
      return false;
    }

    const lockoutEnabled = await getSecuritySetting<boolean>('security.lockout_enabled', true);
    if (!lockoutEnabled) return false;

    const threshold = await getSecuritySetting<number>('security.lockout_threshold', 5);
    const durationMin = await getSecuritySetting<number>('security.lockout_duration_min', 15);
    const since = new Date(Date.now() - durationMin * 60 * 1000);

    const failedCount = await totpRepository.countRecentFailedAttempts(userId, since);

    if (failedCount >= threshold) {
      const lockedUntil = new Date(Date.now() + durationMin * 60 * 1000);
      await totpRepository.lockUser(userId, lockedUntil);
      try {
        await require('../../audit/index').auditLog('auth.account_locked', { actorId: null, entityType: 'User', entityId: userId, details: { lockedUntil } });
      } catch {}
      return true;
    }

    return false;
  },

  checkTotp,
};
