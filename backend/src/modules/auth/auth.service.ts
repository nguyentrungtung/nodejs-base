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
} from '../../common/exception';
import { jobDispatcher } from '../../common/queue';
import { eventBus } from '../../common/events';
import { authRepository } from './auth.repository';
import { MAIL_QUEUE } from '../mail/mail.jobs';
import { TokenPair, RegisterResult, OAuthProviderName, OAuthProfile } from './auth.types';
import type { RegisterDto, LoginDto, RefreshDto, ForgotPasswordDto, ResetPasswordDto, VerifyEmailDto } from './auth.schema';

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

  async login(dto: LoginDto, meta?: { ipAddress?: string; deviceInfo?: string }): Promise<TokenPair> {
    const { getUserPermissions } = getRbacModule();
    const { findUserByEmail, updateUser } = getUserModule();

    const user = await findUserByEmail(dto.email);

    if (!user) {
      throw new UnauthorizedException('Invalid credentials', { code: ErrorCode.INVALID_CREDENTIALS });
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

    // Load permissions
    const permissions = await getUserPermissions(user.id);

    // Sign tokens
    const payload = { sub: user.id, email: user.email, permissions };
    const accessToken = signAccessToken(payload);
    const { token: refreshToken, jti: _jti } = signRefreshToken(payload);
    const tokenHash = sha256(refreshToken);

    // Store refresh token
    await authRepository.createRefreshToken({
      userId: user.id,
      tokenHash,
      ipAddress: meta?.ipAddress,
      deviceInfo: meta?.deviceInfo,
    });

    // Update last login
    await updateUser(user.id, { lastLoginAt: new Date() });

    try {
      await require('../audit/index').auditLog('auth.login_success', { actorId: user.id, actorEmail: user.email, entityType: 'User', entityId: user.id });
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
