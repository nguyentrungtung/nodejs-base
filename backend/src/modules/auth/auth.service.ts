import { randomUUID } from 'crypto';
import { Prisma } from '@prisma/client';
import { hashPassword, verifyPassword, sha256 } from '../../common/utils/hash.util';
import { signAccessToken, signRefreshToken, getTokenRemainingSeconds } from '../../common/utils/jwt.util';
import { redis } from '../../common/cache/redis';
import { isExpired } from '../../common/utils/date.util';
import { generateToken } from '../../common/utils/code-generator.util';
import { ACCESS_TOKEN_TTL, REDIS_BLACKLIST_KEY_PREFIX } from '../../common/constants/security.constant';
import { ErrorCode } from '../../common/constants/error-code.constant';
import { UserStatus } from '../../common/constants/user-status.constant';
import {
  ConflictException,
  UnauthorizedException,
  UnprocessableException,
  LockedException,
} from '../../common/exception';
import { jobDispatcher } from '../../common/queue';
import { eventBus } from '../../common/events';
import { authRepository } from './auth.repository';
import { totpService } from './totp/totp.service';
import { MAIL_QUEUE } from '../mail/mail.jobs';
import { TokenPair, RegisterResult, OAuthProviderName, OAuthProfile, LoginResult, MfaChallengeResponse, MfaSetupRequiredResponse } from './auth.types';
import type { RegisterDto, LoginDto, RefreshDto, ForgotPasswordDto, ResetPasswordDto, VerifyEmailDto, Verify2faDto } from './auth.schema';

function getSettingsModule() {
  return require('../settings/index') as typeof import('../settings/index');
}

function getPasswordPolicyUtil() {
  return require('../../common/utils/password-policy.util') as typeof import('../../common/utils/password-policy.util');
}

// Lazy import to avoid circular dependency — user module index
function getUserModule() {
  return require('../user/index') as {
    checkEmailExists: (email: string) => Promise<boolean>;
    getUserById: (id: string) => Promise<{ id: string; email: string; firstName: string; lastName: string; displayName: string | null; status: string; emailVerified: boolean; locale: string; timezone: string; avatarFileId: string | null; createdAt: Date } | null>;
    findUserByEmail: (email: string) => Promise<{ id: string; email: string; passwordHash: string | null; firstName: string; lastName: string; displayName: string | null; status: string; emailVerified: boolean; locale: string; timezone: string; avatarFileId: string | null; createdAt: Date; deletedAt: Date | null } | null>;
    createUser: (data: { email: string; passwordHash: string | null; firstName: string; lastName: string; avatarUrl?: string | null; status?: string; emailVerified?: boolean; locale?: string; timezone?: string; avatarFileId?: string | null; createdBy?: string }) => Promise<{ id: string; email: string; firstName: string; lastName: string }>;
    updateUser: (id: string, data: Partial<{ passwordHash: string; emailVerified: boolean; lastLoginAt: Date; updatedBy: string }>) => Promise<unknown>;
  };
}

function getRbacModule() {
  return require('../rbac/index') as {
    getUserPermissions: (userId: string) => Promise<string[]>;
  };
}

export const authService = {
  async register(dto: RegisterDto, options?: { baseUrl?: string }): Promise<RegisterResult> {
    const { createUser } = getUserModule();

    // Enforce dynamic password policy from security settings
    const { getSecurityPolicy } = getSettingsModule();
    const { validatePassword } = getPasswordPolicyUtil();
    const secPolicy = await getSecurityPolicy();
    const violations = validatePassword(dto.password, {
      minLength: secPolicy.passwordMinLength,
      requireUpper: secPolicy.passwordRequireUpper,
      requireNumber: secPolicy.passwordRequireNumber,
      requireSpecial: secPolicy.passwordRequireSpecial,
    });
    if (violations.length > 0) {
      throw new UnprocessableException('Password does not meet security requirements', { violations });
    }

    const passwordHash = await hashPassword(dto.password);

    let user: Awaited<ReturnType<typeof createUser>>;
    try {
      user = await createUser({
        email: dto.email,
        passwordHash,
        firstName: dto.firstName,
        lastName: dto.lastName,
        status: UserStatus.ACTIVE,
        emailVerified: false,
        locale: 'en',
        timezone: 'UTC',
      });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new ConflictException('Email address is already registered', {
          code: ErrorCode.EMAIL_ALREADY_EXISTS,
        });
      }
      throw err;
    }

    // Create email verification token
    const token = generateToken(32);
    const tokenHash = sha256(token);
    await authRepository.createEmailVerification(user.id, tokenHash);

    // Enqueue verification email
    const baseUrl = options?.baseUrl ?? process.env['BASE_URL'] ?? 'http://localhost:3000';
    const verificationUrl = `${baseUrl}/api/v1/auth/verify-email?token=${token}`;

    await jobDispatcher.enqueue(MAIL_QUEUE, 'send-verification-email', {
      to: user.email,
      name: user.firstName,
      verificationUrl,
    });

    // Emit domain event
    eventBus.emit('user.registered', {
      userId: user.id,
      email: user.email,
      firstName: user.firstName,
    });

    return {
      userId: user.id,
      email: user.email,
      message: 'Registration successful. Please check your email to verify your account.',
    };
  },

  async login(dto: LoginDto, meta?: { ipAddress?: string; deviceInfo?: string }): Promise<LoginResult> {
    const { getUserPermissions } = getRbacModule();
    const { findUserByEmail, updateUser } = getUserModule();

    const user = await findUserByEmail(dto.email);

    if (!user) {
      throw new UnauthorizedException('Invalid credentials', { code: ErrorCode.INVALID_CREDENTIALS });
    }

    // Check account lock before processing password
    const lockedUntil = (user as unknown as { lockedUntil?: Date | null }).lockedUntil;
    if (lockedUntil && lockedUntil > new Date()) {
      throw new LockedException('Account is temporarily locked due to too many failed login attempts', {
        code: ErrorCode.ACCOUNT_LOCKED,
        lockedUntil: lockedUntil.toISOString(),
      });
    }

    if (!user.passwordHash) {
      throw new UnauthorizedException('This account uses social login. Please sign in with Google or Facebook.', {
        code: ErrorCode.INVALID_CREDENTIALS,
      });
    }

    const passwordValid = await verifyPassword(dto.password, user.passwordHash);
    if (!passwordValid) {
      try {
        await require('../audit/index').auditLog('auth.login_failed', { actorId: null, actorEmail: dto.email, entityType: 'User' });
      } catch (auditErr) {
        require('../../common/logger/logger').logger.error({ err: auditErr }, 'Audit log failed');
      }
      // Record failed attempt and check lockout
      await totpService.recordAndCheckLockout(user.id, meta?.ipAddress ?? '0.0.0.0', false);
      throw new UnauthorizedException('Invalid credentials', { code: ErrorCode.INVALID_CREDENTIALS });
    }

    if (!user.emailVerified) {
      throw new UnauthorizedException('Email address is not verified. Please check your inbox.', {
        code: ErrorCode.EMAIL_NOT_VERIFIED,
      });
    }

    if (user.status === UserStatus.SUSPENDED) {
      throw new UnauthorizedException('Account is suspended', { code: ErrorCode.ACCOUNT_SUSPENDED });
    }

    if (user.status === UserStatus.BANNED) {
      throw new UnauthorizedException('Account is banned', { code: ErrorCode.ACCOUNT_BANNED });
    }

    // Password is valid — clear lockout and record success
    await totpService.recordAndCheckLockout(user.id, meta?.ipAddress ?? '0.0.0.0', true);

    // Check if 2FA is enabled
    const totpStatus = await totpService.getStatus(user.id);
    if (totpStatus.enabled) {
      const challengeToken = await totpService.createMfaChallenge(user.id);
      const response: MfaChallengeResponse = { mfaRequired: true, challengeToken };
      return response;
    }

    // Enforce require_2fa policy
    const { getSecurityPolicy: getLoginPolicy } = getSettingsModule();
    const loginPolicy = await getLoginPolicy();
    if (loginPolicy.require2fa) {
      const setupToken = randomUUID();
      await redis.set(`totp:forced_setup:${setupToken}`, JSON.stringify({ userId: user.id, email: user.email }), 'EX', 600);
      return { requires2faSetup: true as const, setupToken, message: 'Two-factor authentication is required by your organization. Please set it up to continue.' };
    }

    return authService._issueTokenPair(user.id, user.email, meta);
  },

  async completeMfaLogin(dto: Verify2faDto, meta?: { ipAddress?: string; deviceInfo?: string }): Promise<TokenPair> {
    const userId = await totpService.verifyMfaChallenge(dto.challengeToken, dto.totpCode);
    return authService._issueTokenPair(userId, undefined, meta);
  },

  async _issueTokenPair(
    userId: string,
    email?: string,
    meta?: { ipAddress?: string; deviceInfo?: string }
  ): Promise<TokenPair> {
    const { getUserPermissions } = getRbacModule();
    const { getUserById, updateUser } = getUserModule();

    const user = await getUserById(userId);
    if (!user) throw new UnauthorizedException('User not found', { code: ErrorCode.USER_NOT_FOUND });

    const permissions = await getUserPermissions(userId);
    const payload = { sub: userId, email: user.email, permissions };
    const accessToken = signAccessToken(payload);
    const { token: refreshToken, jti: _jti } = signRefreshToken(payload);
    const tokenHash = sha256(refreshToken);

    await authRepository.createRefreshToken({
      userId,
      tokenHash,
      ipAddress: meta?.ipAddress,
      deviceInfo: meta?.deviceInfo,
    });

    await updateUser(userId, { lastLoginAt: new Date() });

    try {
      await require('../audit/index').auditLog('auth.login_success', { actorId: userId, actorEmail: user.email, entityType: 'User', entityId: userId });
    } catch (auditErr) {
      require('../../common/logger/logger').logger.error({ err: auditErr }, 'Audit log failed');
    }

    return {
      accessToken,
      refreshToken,
      expiresIn: ACCESS_TOKEN_TTL,
      permissions,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        displayName: user.displayName ?? null,
        status: user.status,
        emailVerified: user.emailVerified,
        locale: user.locale,
        timezone: user.timezone,
        avatarFileId: user.avatarFileId ?? null,
        createdAt: user.createdAt,
      },
    };
  },

  async refresh(dto: RefreshDto): Promise<TokenPair> {
    const { getUserPermissions } = getRbacModule();

    const tokenHash = sha256(dto.refreshToken);
    const stored = await authRepository.findRefreshTokenByHash(tokenHash);

    if (!stored) {
      throw new UnauthorizedException('Invalid refresh token', { code: ErrorCode.TOKEN_INVALID });
    }

    // Token already revoked = theft detection
    if (stored.revokedAt) {
      // Revoke all sessions for security
      await authRepository.revokeAllUserRefreshTokens(stored.userId);
      throw new UnauthorizedException('Token reuse detected. All sessions revoked.', {
        code: ErrorCode.TOKEN_REVOKED,
      });
    }

    if (isExpired(stored.expiresAt)) {
      throw new UnauthorizedException('Refresh token has expired', { code: ErrorCode.TOKEN_EXPIRED });
    }

    const user = stored.user;

    // Revoke old token
    await authRepository.revokeRefreshToken(stored.id);

    // Issue new token pair
    const permissions = await getUserPermissions(user.id);
    const payload = { sub: user.id, email: user.email, permissions };
    const accessToken = signAccessToken(payload);
    const { token: refreshToken } = signRefreshToken(payload);
    const newTokenHash = sha256(refreshToken);

    await authRepository.createRefreshToken({
      userId: user.id,
      tokenHash: newTokenHash,
      ipAddress: stored.ipAddress ?? undefined,
      deviceInfo: stored.deviceInfo ?? undefined,
    });

    return {
      accessToken,
      refreshToken,
      expiresIn: ACCESS_TOKEN_TTL,
      permissions,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        displayName: user.displayName ?? null,
        status: user.status,
        emailVerified: user.emailVerified,
        locale: user.locale,
        timezone: user.timezone,
        avatarFileId: user.avatarFileId ?? null,
        createdAt: user.createdAt,
      },
    };
  },

  async logout(accessToken: string, refreshToken: string): Promise<void> {
    // Blacklist access token
    const remainingSeconds = getTokenRemainingSeconds(accessToken);
    const decoded = await import('../../common/utils/jwt.util').then((m) =>
      m.decodeToken(accessToken)
    );
    if (decoded?.jti && remainingSeconds > 0) {
      await redis.set(
        `${REDIS_BLACKLIST_KEY_PREFIX}${decoded.jti}`,
        '1',
        'EX',
        remainingSeconds
      );
    }

    // Revoke refresh token
    const tokenHash = sha256(refreshToken);
    const stored = await authRepository.findRefreshTokenByHash(tokenHash);
    if (stored) {
      await authRepository.revokeRefreshToken(stored.id);
    }
  },

  async logoutAll(userId: string, currentAccessToken: string): Promise<void> {
    // Blacklist current access token
    const remainingSeconds = getTokenRemainingSeconds(currentAccessToken);
    const decoded = await import('../../common/utils/jwt.util').then((m) =>
      m.decodeToken(currentAccessToken)
    );
    if (decoded?.jti && remainingSeconds > 0) {
      await redis.set(
        `${REDIS_BLACKLIST_KEY_PREFIX}${decoded.jti}`,
        '1',
        'EX',
        remainingSeconds
      );
    }

    // Revoke all refresh tokens
    await authRepository.revokeAllUserRefreshTokens(userId);
  },

  async forgotPassword(dto: ForgotPasswordDto, options?: { baseUrl?: string }): Promise<void> {
    const { findUserByEmail } = getUserModule();
    const user = await findUserByEmail(dto.email);

    // Always return success to prevent email enumeration
    if (!user || !user.emailVerified) return;

    const token = generateToken(32);
    const tokenHash = sha256(token);
    await authRepository.createPasswordReset(user.id, tokenHash);

    const baseUrl = options?.baseUrl ?? process.env['BASE_URL'] ?? 'http://localhost:3000';
    const resetUrl = `${baseUrl}/reset-password?token=${token}`;

    await jobDispatcher.enqueue(MAIL_QUEUE, 'send-password-reset', {
      to: user.email,
      name: user.firstName,
      resetUrl,
      expiryMinutes: 60,
    });
  },

  async resetPassword(dto: ResetPasswordDto): Promise<void> {
    const { updateUser } = getUserModule();
    const tokenHash = sha256(dto.token);
    const reset = await authRepository.findPasswordResetByHash(tokenHash);

    if (!reset || reset.usedAt || isExpired(reset.expiresAt)) {
      throw new UnprocessableException('Invalid or expired password reset token', {
        code: ErrorCode.TOKEN_EXPIRED,
      });
    }

    // Enforce dynamic password policy
    const { getSecurityPolicy: getPolicy } = getSettingsModule();
    const { validatePassword: validatePwd } = getPasswordPolicyUtil();
    const resetPolicy = await getPolicy();
    const resetViolations = validatePwd(dto.newPassword, {
      minLength: resetPolicy.passwordMinLength,
      requireUpper: resetPolicy.passwordRequireUpper,
      requireNumber: resetPolicy.passwordRequireNumber,
      requireSpecial: resetPolicy.passwordRequireSpecial,
    });
    if (resetViolations.length > 0) {
      throw new UnprocessableException('Password does not meet security requirements', { violations: resetViolations });
    }

    const passwordHash = await hashPassword(dto.newPassword);
    await updateUser(reset.userId, { passwordHash });

    await authRepository.markPasswordResetUsed(reset.id);
    await authRepository.revokeAllUserRefreshTokens(reset.userId);

    try {
      await require('../audit/index').auditLog('auth.password_reset', { actorId: reset.userId, entityType: 'User', entityId: reset.userId });
    } catch (auditErr) {
      require('../../common/logger/logger').logger.error({ err: auditErr }, 'Audit log failed');
    }

    eventBus.emit('password.reset', { userId: reset.userId, email: reset.user.email });
  },

  async oauthLogin(
    provider: OAuthProviderName,
    profile: OAuthProfile,
    meta?: { ipAddress?: string; deviceInfo?: string }
  ): Promise<TokenPair> {
    const { getUserPermissions } = getRbacModule();
    const { findUserByEmail, createUser, updateUser } = getUserModule();

    const existing = await findUserByEmail(profile.email);
    let userId: string;
    let userEmail: string;
    let userFirstName: string;
    let userStatus: string;

    if (existing) {
      userId = existing.id;
      userEmail = existing.email;
      userFirstName = existing.firstName;
      userStatus = existing.status;
    } else {
      const created = await createUser({
        email: profile.email,
        passwordHash: null,
        firstName: profile.firstName,
        lastName: profile.lastName,
        avatarUrl: profile.avatarUrl ?? null,
        status: UserStatus.ACTIVE,
        emailVerified: true,
        locale: 'en',
        timezone: 'UTC',
        avatarFileId: null,
      });
      userId = created.id;
      userEmail = created.email;
      userFirstName = created.firstName;
      userStatus = UserStatus.ACTIVE;

      eventBus.emit('user.oauth_registered', {
        userId: created.id,
        email: created.email,
        firstName: created.firstName,
        provider,
      });
    }

    if (userStatus === UserStatus.SUSPENDED) {
      throw new UnauthorizedException('Account is suspended', { code: ErrorCode.ACCOUNT_SUSPENDED });
    }

    if (userStatus === UserStatus.BANNED) {
      throw new UnauthorizedException('Account is banned', { code: ErrorCode.ACCOUNT_BANNED });
    }

    await authRepository.upsertOAuthProvider({
      userId,
      provider,
      providerId: profile.id,
    });

    const permissions = await getUserPermissions(userId);
    const payload = { sub: userId, email: userEmail, permissions };
    const accessToken = signAccessToken(payload);
    const { token: refreshToken } = signRefreshToken(payload);
    const tokenHash = sha256(refreshToken);

    await authRepository.createRefreshToken({
      userId,
      tokenHash,
      ipAddress: meta?.ipAddress,
      deviceInfo: meta?.deviceInfo,
    });

    await updateUser(userId, { lastLoginAt: new Date() });

    try {
      await require('../audit/index').auditLog('auth.login_success', {
        actorId: userId,
        actorEmail: userEmail,
        entityType: 'User',
        entityId: userId,
      });
    } catch (auditErr) {
      require('../../common/logger/logger').logger.error({ err: auditErr }, 'Audit log failed');
    }

    const { getUserById } = getUserModule();
    const fullUser = await getUserById(userId);

    return {
      accessToken,
      refreshToken,
      expiresIn: ACCESS_TOKEN_TTL,
      permissions,
      user: {
        id: fullUser?.id ?? userId,
        email: fullUser?.email ?? userEmail,
        firstName: fullUser?.firstName ?? userFirstName,
        lastName: fullUser?.lastName ?? '',
        displayName: fullUser?.displayName ?? null,
        status: fullUser?.status ?? userStatus,
        emailVerified: fullUser?.emailVerified ?? true,
        locale: fullUser?.locale ?? 'en',
        timezone: fullUser?.timezone ?? 'UTC',
        avatarFileId: fullUser?.avatarFileId ?? null,
        createdAt: fullUser?.createdAt ?? new Date(),
      },
    };
  },

  async verifyEmail(dto: VerifyEmailDto): Promise<void> {
    const { updateUser } = getUserModule();
    const tokenHash = sha256(dto.token);
    const verification = await authRepository.findEmailVerificationByHash(tokenHash);

    if (!verification || verification.verifiedAt || isExpired(verification.expiresAt)) {
      throw new UnprocessableException('Invalid or expired verification token', {
        code: ErrorCode.TOKEN_EXPIRED,
      });
    }

    await updateUser(verification.userId, { emailVerified: true });

    await authRepository.markEmailVerified(verification.id);

    try {
      await require('../audit/index').auditLog('auth.email_verified', { actorId: verification.userId, entityType: 'User', entityId: verification.userId });
    } catch (auditErr) {
      require('../../common/logger/logger').logger.error({ err: auditErr }, 'Audit log failed');
    }

    eventBus.emit('user.verified', {
      userId: verification.userId,
      email: verification.user.email,
    });

    eventBus.emit('email.verified', {
      userId: verification.userId,
      email: verification.user.email,
    });
  },
};
