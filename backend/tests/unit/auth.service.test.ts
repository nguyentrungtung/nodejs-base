// ─── Mocks must be declared before any imports ───────────────────────────────

const mockAuthRepo = {
  createRefreshToken: jest.fn(),
  findRefreshTokenByHash: jest.fn(),
  revokeRefreshToken: jest.fn(),
  revokeAllUserRefreshTokens: jest.fn(),
  createPasswordReset: jest.fn(),
  findPasswordResetByHash: jest.fn(),
  markPasswordResetUsed: jest.fn(),
  createEmailVerification: jest.fn(),
  findEmailVerificationByHash: jest.fn(),
  markEmailVerified: jest.fn(),
};
jest.mock('@modules/auth/auth.repository', () => ({ authRepository: mockAuthRepo }));

const mockCheckEmailExists = jest.fn();
const mockGetUserById = jest.fn();
const mockFindUserByEmail = jest.fn();
const mockCreateUser = jest.fn();
const mockUpdateUser = jest.fn();
jest.mock('@modules/user/index', () => ({
  checkEmailExists: (...args: unknown[]) => mockCheckEmailExists(...args),
  getUserById: (...args: unknown[]) => mockGetUserById(...args),
  findUserByEmail: (...args: unknown[]) => mockFindUserByEmail(...args),
  createUser: (...args: unknown[]) => mockCreateUser(...args),
  updateUser: (...args: unknown[]) => mockUpdateUser(...args),
}));

const mockGetUserPermissions = jest.fn();
jest.mock('@modules/rbac/index', () => ({
  getUserPermissions: (...args: unknown[]) => mockGetUserPermissions(...args),
}));

const mockAuditLog = jest.fn();
jest.mock('@modules/audit/index', () => ({ auditLog: (...args: unknown[]) => mockAuditLog(...args) }));

jest.mock('@common/db/prisma', () => ({ prisma: {} }));

const mockHashPassword = jest.fn().mockResolvedValue('hashed_pw');
const mockVerifyPassword = jest.fn();
const mockSha256 = jest.fn((s: string) => `hash:${s}`);
jest.mock('@common/utils/hash.util', () => ({
  hashPassword: (...args: unknown[]) => mockHashPassword(...args),
  verifyPassword: (...args: unknown[]) => mockVerifyPassword(...args),
  sha256: (s: string) => mockSha256(s),
}));

const mockSignAccessToken = jest.fn().mockReturnValue('access_token');
const mockSignRefreshToken = jest.fn().mockReturnValue({ token: 'refresh_token', jti: 'jti-abc' });
const mockGetTokenRemainingSeconds = jest.fn().mockReturnValue(900);
const mockDecodeToken = jest.fn().mockReturnValue({ jti: 'jti-abc', sub: 'user-123' });
jest.mock('@common/utils/jwt.util', () => ({
  signAccessToken: (...args: unknown[]) => mockSignAccessToken(...args),
  signRefreshToken: (...args: unknown[]) => mockSignRefreshToken(...args),
  getTokenRemainingSeconds: (...args: unknown[]) => mockGetTokenRemainingSeconds(...args),
  decodeToken: (...args: unknown[]) => mockDecodeToken(...args),
}));

const mockRedisSet = jest.fn();
jest.mock('@common/cache/redis', () => ({ redis: { set: (...args: unknown[]) => mockRedisSet(...args) } }));

const mockEnqueue = jest.fn();
jest.mock('@common/queue', () => ({ jobDispatcher: { enqueue: (...args: unknown[]) => mockEnqueue(...args) } }));

const mockEmit = jest.fn();
jest.mock('@common/events', () => ({ eventBus: { emit: (...args: unknown[]) => mockEmit(...args) } }));

const mockIsExpired = jest.fn().mockReturnValue(false);
jest.mock('@common/utils/date.util', () => ({ isExpired: (d: Date) => mockIsExpired(d) }));

const mockGenerateToken = jest.fn().mockReturnValue('tok32chars');
jest.mock('@common/utils/code-generator.util', () => ({
  generateToken: (n: number) => mockGenerateToken(n),
}));

jest.mock('@common/logger/logger', () => ({ logger: { error: jest.fn(), warn: jest.fn(), info: jest.fn(), debug: jest.fn() } }));

jest.mock('@modules/mail/mail.jobs', () => ({ MAIL_QUEUE: 'mail' }));

const mockGetSecurityPolicy = jest.fn().mockResolvedValue({
  require2fa: false,
  lockoutEnabled: true,
  lockoutThreshold: 5,
  lockoutDurationMin: 15,
  passwordMinLength: 8,
  passwordRequireUpper: false,
  passwordRequireNumber: false,
  passwordRequireSpecial: false,
  maxSessionsPerUser: 10,
});
jest.mock('@modules/settings/index', () => ({
  getSecurityPolicy: (...args: unknown[]) => mockGetSecurityPolicy(...args),
}));

const mockTotpRecordAndCheckLockout = jest.fn().mockResolvedValue(undefined);
const mockTotpGetStatus = jest.fn().mockResolvedValue({ enabled: false });
const mockTotpCreateMfaChallenge = jest.fn();
jest.mock('@modules/auth/totp/totp.service', () => ({
  totpService: {
    recordAndCheckLockout: (...args: unknown[]) => mockTotpRecordAndCheckLockout(...args),
    getStatus: (...args: unknown[]) => mockTotpGetStatus(...args),
    createMfaChallenge: (...args: unknown[]) => mockTotpCreateMfaChallenge(...args),
  },
}));

// ─── Imports ──────────────────────────────────────────────────────────────────

import { authService } from '../../src/modules/auth/auth.service';
import { ConflictException, UnauthorizedException, UnprocessableException } from '../../src/common/exception';

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const MOCK_USER = {
  id: 'user-123',
  email: 'alice@example.com',
  firstName: 'Alice',
  lastName: 'Smith',
  passwordHash: 'hashed_pw',
  status: 'active',
  emailVerified: true,
  locale: 'en',
  timezone: 'UTC',
  deletedAt: null,
};

const MOCK_REFRESH_TOKEN = {
  id: 'rt-1',
  userId: 'user-123',
  tokenHash: 'hash:refresh_token',
  revokedAt: null,
  expiresAt: new Date(Date.now() + 7 * 86_400_000), // 7 days ahead
  ipAddress: '127.0.0.1',
  deviceInfo: 'Chrome',
  user: { id: 'user-123', email: 'alice@example.com' },
};

beforeEach(() => {
  jest.clearAllMocks();
  mockIsExpired.mockReturnValue(false);
  mockGetUserPermissions.mockResolvedValue(['user.view.me']);
});

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('AuthService', () => {
  // ── register ──────────────────────────────────────────────────────────────

  describe('register', () => {
    it('throws ConflictException when email already exists', async () => {
      // Service catches Prisma P2002 (unique constraint) and converts it to ConflictException
      const { Prisma } = require('@prisma/client');
      mockCreateUser.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError(
          'Unique constraint failed on the fields: (`email`)',
          { code: 'P2002', clientVersion: '5.0.0', meta: { target: ['email'] } }
        )
      );

      await expect(
        authService.register({ email: 'alice@example.com', password: 'Pass@1234', firstName: 'Alice', lastName: 'Smith' })
      ).rejects.toThrow(ConflictException);
    });

    it('creates user, queues verification email and emits event on success', async () => {
      mockCheckEmailExists.mockResolvedValue(false);
      mockCreateUser.mockResolvedValue(MOCK_USER);
      mockAuthRepo.createEmailVerification.mockResolvedValue(undefined);
      mockEnqueue.mockResolvedValue(undefined);

      const result = await authService.register({
        email: 'alice@example.com',
        password: 'Pass@1234',
        firstName: 'Alice',
        lastName: 'Smith',
      });

      expect(result.email).toBe('alice@example.com');
      expect(result.userId).toBe('user-123');
      expect(mockHashPassword).toHaveBeenCalledWith('Pass@1234');
      expect(mockCreateUser).toHaveBeenCalled();
      expect(mockAuthRepo.createEmailVerification).toHaveBeenCalled();
      expect(mockEnqueue).toHaveBeenCalledWith('mail', 'send-verification-email', expect.objectContaining({
        to: 'alice@example.com',
        name: 'Alice',
      }));
      expect(mockEmit).toHaveBeenCalledWith('user.registered', expect.objectContaining({
        userId: 'user-123',
        email: 'alice@example.com',
      }));
    });
  });

  // ── login ─────────────────────────────────────────────────────────────────

  describe('login', () => {
    it('throws UnauthorizedException when user not found', async () => {
      mockFindUserByEmail.mockResolvedValue(null);

      await expect(
        authService.login({ email: 'unknown@example.com', password: 'Pass@1234' })
      ).rejects.toThrow(UnauthorizedException);
    });

    it('throws UnauthorizedException when password is wrong', async () => {
      mockFindUserByEmail.mockResolvedValue(MOCK_USER);
      mockVerifyPassword.mockResolvedValue(false);
      mockAuditLog.mockResolvedValue(undefined);

      await expect(
        authService.login({ email: 'alice@example.com', password: 'wrong_pw' })
      ).rejects.toThrow(UnauthorizedException);
    });

    it('throws UnauthorizedException when email not verified', async () => {
      mockFindUserByEmail.mockResolvedValue({ ...MOCK_USER, emailVerified: false });
      mockVerifyPassword.mockResolvedValue(true);

      await expect(
        authService.login({ email: 'alice@example.com', password: 'Pass@1234' })
      ).rejects.toThrow('Email address is not verified');
    });

    it('throws UnauthorizedException when account is suspended', async () => {
      mockFindUserByEmail.mockResolvedValue({ ...MOCK_USER, status: 'suspended' });
      mockVerifyPassword.mockResolvedValue(true);

      await expect(
        authService.login({ email: 'alice@example.com', password: 'Pass@1234' })
      ).rejects.toThrow('Account is suspended');
    });

    it('throws UnauthorizedException when account is banned', async () => {
      mockFindUserByEmail.mockResolvedValue({ ...MOCK_USER, status: 'banned' });
      mockVerifyPassword.mockResolvedValue(true);

      await expect(
        authService.login({ email: 'alice@example.com', password: 'Pass@1234' })
      ).rejects.toThrow('Account is banned');
    });

    it('returns TokenPair on valid credentials', async () => {
      mockFindUserByEmail.mockResolvedValue(MOCK_USER);
      mockGetUserById.mockResolvedValue(MOCK_USER);
      mockVerifyPassword.mockResolvedValue(true);
      mockUpdateUser.mockResolvedValue(MOCK_USER);
      mockAuthRepo.createRefreshToken.mockResolvedValue(undefined);
      mockAuditLog.mockResolvedValue(undefined);

      const result = await authService.login(
        { email: 'alice@example.com', password: 'Pass@1234' },
        { ipAddress: '127.0.0.1' }
      );

      expect(result.accessToken).toBe('access_token');
      expect(result.refreshToken).toBe('refresh_token');
      expect(result.expiresIn).toBeGreaterThan(0);
      expect(mockSignAccessToken).toHaveBeenCalled();
      expect(mockSignRefreshToken).toHaveBeenCalled();
      expect(mockAuthRepo.createRefreshToken).toHaveBeenCalledWith(
        expect.objectContaining({ userId: 'user-123', ipAddress: '127.0.0.1' })
      );
    });
  });

  // ── refresh ───────────────────────────────────────────────────────────────

  describe('refresh', () => {
    it('throws UnauthorizedException when refresh token not found', async () => {
      mockAuthRepo.findRefreshTokenByHash.mockResolvedValue(null);

      await expect(
        authService.refresh({ refreshToken: 'invalid_token' })
      ).rejects.toThrow('Invalid refresh token');
    });

    it('revokes all sessions and throws on token reuse (theft detection)', async () => {
      mockAuthRepo.findRefreshTokenByHash.mockResolvedValue({
        ...MOCK_REFRESH_TOKEN,
        revokedAt: new Date(), // already revoked = reuse
      });
      mockAuthRepo.revokeAllUserRefreshTokens.mockResolvedValue(undefined);

      await expect(
        authService.refresh({ refreshToken: 'stolen_token' })
      ).rejects.toThrow('Token reuse detected');

      expect(mockAuthRepo.revokeAllUserRefreshTokens).toHaveBeenCalledWith('user-123');
    });

    it('throws UnauthorizedException when refresh token is expired', async () => {
      mockAuthRepo.findRefreshTokenByHash.mockResolvedValue(MOCK_REFRESH_TOKEN);
      mockIsExpired.mockReturnValue(true);

      await expect(
        authService.refresh({ refreshToken: 'expired_token' })
      ).rejects.toThrow('Refresh token has expired');
    });

    it('returns new TokenPair and rotates token on success', async () => {
      mockAuthRepo.findRefreshTokenByHash.mockResolvedValue(MOCK_REFRESH_TOKEN);
      mockIsExpired.mockReturnValue(false);
      mockAuthRepo.revokeRefreshToken.mockResolvedValue(undefined);
      mockAuthRepo.createRefreshToken.mockResolvedValue(undefined);

      const result = await authService.refresh({ refreshToken: 'refresh_token' });

      expect(result.accessToken).toBe('access_token');
      expect(result.refreshToken).toBe('refresh_token');
      expect(mockAuthRepo.revokeRefreshToken).toHaveBeenCalledWith('rt-1');
      expect(mockAuthRepo.createRefreshToken).toHaveBeenCalled();
    });
  });

  // ── logout ────────────────────────────────────────────────────────────────

  describe('logout', () => {
    it('blacklists jti in Redis and revokes refresh token', async () => {
      mockGetTokenRemainingSeconds.mockReturnValue(900);
      mockDecodeToken.mockReturnValue({ jti: 'jti-abc' });
      mockAuthRepo.findRefreshTokenByHash.mockResolvedValue(MOCK_REFRESH_TOKEN);
      mockAuthRepo.revokeRefreshToken.mockResolvedValue(undefined);

      await authService.logout('access_token', 'refresh_token');

      expect(mockRedisSet).toHaveBeenCalledWith('blacklist:jti-abc', '1', 'EX', 900);
      expect(mockAuthRepo.revokeRefreshToken).toHaveBeenCalledWith('rt-1');
    });

    it('skips Redis blacklist when token has no remaining time', async () => {
      mockGetTokenRemainingSeconds.mockReturnValue(0);
      mockDecodeToken.mockReturnValue({ jti: 'jti-abc' });
      mockAuthRepo.findRefreshTokenByHash.mockResolvedValue(null);

      await authService.logout('expired_access', 'refresh_token');

      expect(mockRedisSet).not.toHaveBeenCalled();
    });
  });

  // ── logoutAll ─────────────────────────────────────────────────────────────

  describe('logoutAll', () => {
    it('blacklists current access token and revokes all refresh tokens', async () => {
      mockGetTokenRemainingSeconds.mockReturnValue(600);
      mockDecodeToken.mockReturnValue({ jti: 'jti-abc' });
      mockAuthRepo.revokeAllUserRefreshTokens.mockResolvedValue(undefined);

      await authService.logoutAll('user-123', 'access_token');

      expect(mockRedisSet).toHaveBeenCalledWith('blacklist:jti-abc', '1', 'EX', 600);
      expect(mockAuthRepo.revokeAllUserRefreshTokens).toHaveBeenCalledWith('user-123');
    });
  });

  // ── forgotPassword ────────────────────────────────────────────────────────

  describe('forgotPassword', () => {
    it('returns silently when user not found (no email enumeration)', async () => {
      mockFindUserByEmail.mockResolvedValue(null);

      await expect(
        authService.forgotPassword({ email: 'unknown@example.com' })
      ).resolves.toBeUndefined();

      expect(mockAuthRepo.createPasswordReset).not.toHaveBeenCalled();
    });

    it('returns silently when email not verified', async () => {
      mockFindUserByEmail.mockResolvedValue({ ...MOCK_USER, emailVerified: false });

      await expect(
        authService.forgotPassword({ email: 'alice@example.com' })
      ).resolves.toBeUndefined();

      expect(mockAuthRepo.createPasswordReset).not.toHaveBeenCalled();
    });

    it('creates password reset token and enqueues email when user is verified', async () => {
      mockFindUserByEmail.mockResolvedValue({ ...MOCK_USER, emailVerified: true });
      mockAuthRepo.createPasswordReset.mockResolvedValue(undefined);
      mockEnqueue.mockResolvedValue(undefined);

      await authService.forgotPassword({ email: 'alice@example.com' });

      expect(mockAuthRepo.createPasswordReset).toHaveBeenCalledWith('user-123', expect.any(String));
      expect(mockEnqueue).toHaveBeenCalledWith('mail', 'send-password-reset', expect.objectContaining({
        to: 'alice@example.com',
      }));
    });
  });

  // ── resetPassword ─────────────────────────────────────────────────────────

  describe('resetPassword', () => {
    const MOCK_RESET = {
      id: 'reset-1',
      userId: 'user-123',
      tokenHash: 'hash:tok32chars',
      usedAt: null,
      expiresAt: new Date(Date.now() + 3_600_000),
      user: { email: 'alice@example.com' },
    };

    it('throws UnprocessableException when reset token not found', async () => {
      mockAuthRepo.findPasswordResetByHash.mockResolvedValue(null);

      await expect(
        authService.resetPassword({ token: 'bad_token', newPassword: 'NewPass@1234' })
      ).rejects.toThrow(UnprocessableException);
    });

    it('throws UnprocessableException when token already used', async () => {
      mockAuthRepo.findPasswordResetByHash.mockResolvedValue({
        ...MOCK_RESET,
        usedAt: new Date(),
      });

      await expect(
        authService.resetPassword({ token: 'used_token', newPassword: 'NewPass@1234' })
      ).rejects.toThrow(UnprocessableException);
    });

    it('throws UnprocessableException when token is expired', async () => {
      mockAuthRepo.findPasswordResetByHash.mockResolvedValue(MOCK_RESET);
      mockIsExpired.mockReturnValue(true);

      await expect(
        authService.resetPassword({ token: 'expired_token', newPassword: 'NewPass@1234' })
      ).rejects.toThrow(UnprocessableException);
    });

    it('updates password and revokes all sessions on valid token', async () => {
      mockAuthRepo.findPasswordResetByHash.mockResolvedValue(MOCK_RESET);
      mockIsExpired.mockReturnValue(false);
      mockUpdateUser.mockResolvedValue(MOCK_USER);
      mockAuthRepo.markPasswordResetUsed.mockResolvedValue(undefined);
      mockAuthRepo.revokeAllUserRefreshTokens.mockResolvedValue(undefined);
      mockAuditLog.mockResolvedValue(undefined);

      await authService.resetPassword({ token: 'valid_token', newPassword: 'NewPass@1234' });

      expect(mockHashPassword).toHaveBeenCalledWith('NewPass@1234');
      expect(mockUpdateUser).toHaveBeenCalledWith(
        'user-123',
        expect.objectContaining({ passwordHash: expect.any(String) })
      );
      expect(mockAuthRepo.markPasswordResetUsed).toHaveBeenCalledWith('reset-1');
      expect(mockAuthRepo.revokeAllUserRefreshTokens).toHaveBeenCalledWith('user-123');
      expect(mockEmit).toHaveBeenCalledWith('password.reset', expect.any(Object));
    });
  });

  // ── verifyEmail ───────────────────────────────────────────────────────────

  describe('verifyEmail', () => {
    const MOCK_VERIFICATION = {
      id: 'ev-1',
      userId: 'user-123',
      tokenHash: 'hash:tok32chars',
      verifiedAt: null,
      expiresAt: new Date(Date.now() + 86_400_000),
      user: { email: 'alice@example.com' },
    };

    it('throws UnprocessableException when verification token not found', async () => {
      mockAuthRepo.findEmailVerificationByHash.mockResolvedValue(null);

      await expect(
        authService.verifyEmail({ token: 'bad_token' })
      ).rejects.toThrow(UnprocessableException);
    });

    it('throws UnprocessableException when email already verified', async () => {
      mockAuthRepo.findEmailVerificationByHash.mockResolvedValue({
        ...MOCK_VERIFICATION,
        verifiedAt: new Date(),
      });

      await expect(
        authService.verifyEmail({ token: 'used_token' })
      ).rejects.toThrow(UnprocessableException);
    });

    it('throws UnprocessableException when token is expired', async () => {
      mockAuthRepo.findEmailVerificationByHash.mockResolvedValue(MOCK_VERIFICATION);
      mockIsExpired.mockReturnValue(true);

      await expect(
        authService.verifyEmail({ token: 'expired_token' })
      ).rejects.toThrow(UnprocessableException);
    });

    it('marks user as verified, calls markEmailVerified, and emits events', async () => {
      mockAuthRepo.findEmailVerificationByHash.mockResolvedValue(MOCK_VERIFICATION);
      mockIsExpired.mockReturnValue(false);
      mockUpdateUser.mockResolvedValue({ ...MOCK_USER, emailVerified: true });
      mockAuthRepo.markEmailVerified.mockResolvedValue(undefined);
      mockAuditLog.mockResolvedValue(undefined);

      await authService.verifyEmail({ token: 'valid_token' });

      expect(mockUpdateUser).toHaveBeenCalledWith(
        'user-123',
        expect.objectContaining({ emailVerified: true })
      );
      expect(mockAuthRepo.markEmailVerified).toHaveBeenCalledWith('ev-1');
      expect(mockEmit).toHaveBeenCalledWith('user.verified', expect.any(Object));
      expect(mockEmit).toHaveBeenCalledWith('email.verified', expect.any(Object));
    });
  });
});
