// ─── Mocks must be declared before any imports ───────────────────────────────

const mockAuthRepo = {
  createRefreshToken: jest.fn(),
  upsertOAuthProvider: jest.fn(),
  findOAuthProvider: jest.fn(),
};
jest.mock('@modules/auth/auth.repository', () => ({ authRepository: mockAuthRepo }));

const mockGetUserPermissions = jest.fn();
jest.mock('@modules/rbac/index', () => ({
  getUserPermissions: (...args: unknown[]) => mockGetUserPermissions(...args),
}));

const mockAuditLog = jest.fn();
jest.mock('@modules/audit/index', () => ({ auditLog: (...args: unknown[]) => mockAuditLog(...args) }));

jest.mock('@common/db/prisma', () => ({ prisma: {} }));

const mockFindUserByEmail = jest.fn();
const mockCreateUser = jest.fn();
const mockUpdateUser = jest.fn();
jest.mock('@modules/user/index', () => ({
  checkEmailExists: jest.fn().mockResolvedValue(false),
  getUserById: jest.fn(),
  findUserByEmail: (...args: unknown[]) => mockFindUserByEmail(...args),
  createUser: (...args: unknown[]) => mockCreateUser(...args),
  updateUser: (...args: unknown[]) => mockUpdateUser(...args),
}));

const mockSignAccessToken = jest.fn().mockReturnValue('access_token_oauth');
const mockSignRefreshToken = jest.fn().mockReturnValue({ token: 'refresh_token_oauth', jti: 'jti-oauth' });
jest.mock('@common/utils/jwt.util', () => ({
  signAccessToken: (...args: unknown[]) => mockSignAccessToken(...args),
  signRefreshToken: (...args: unknown[]) => mockSignRefreshToken(...args),
  getTokenRemainingSeconds: jest.fn().mockReturnValue(900),
  decodeToken: jest.fn().mockReturnValue({ jti: 'jti-oauth', sub: 'user-123' }),
}));

const mockSha256 = jest.fn((s: string) => `hash:${s}`);
jest.mock('@common/utils/hash.util', () => ({
  hashPassword: jest.fn(),
  verifyPassword: jest.fn(),
  sha256: (s: string) => mockSha256(s),
}));

jest.mock('@common/cache/redis', () => ({ redis: { set: jest.fn() } }));
jest.mock('@common/queue', () => ({ jobDispatcher: { enqueue: jest.fn() } }));

const mockEmit = jest.fn();
jest.mock('@common/events', () => ({ eventBus: { emit: (...args: unknown[]) => mockEmit(...args) } }));

jest.mock('@common/utils/date.util', () => ({ isExpired: jest.fn().mockReturnValue(false) }));
jest.mock('@common/utils/code-generator.util', () => ({ generateToken: jest.fn().mockReturnValue('tok32') }));
jest.mock('@common/logger/logger', () => ({ logger: { error: jest.fn() } }));
jest.mock('@modules/mail/mail.jobs', () => ({ MAIL_QUEUE: 'mail' }));

// ─── Imports ──────────────────────────────────────────────────────────────────

import { authService } from '@modules/auth/auth.service';
import { UserStatus } from '@common/constants/user-status.constant';
import { ACCESS_TOKEN_TTL } from '@common/constants/security.constant';

// ─── Test data ────────────────────────────────────────────────────────────────

const oauthProfile = {
  id: 'google-sub-001',
  email: 'oauth@example.com',
  firstName: 'OAuth',
  lastName: 'User',
  avatarUrl: 'https://example.com/avatar.jpg',
};

const existingUser = {
  id: 'user-uuid-001',
  email: 'oauth@example.com',
  firstName: 'OAuth',
  lastName: 'User',
  passwordHash: null,
  status: UserStatus.ACTIVE,
  emailVerified: true,
  locale: 'en',
  timezone: 'UTC',
  deletedAt: null,
};

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('authService.oauthLogin', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetUserPermissions.mockResolvedValue(['user.view.me', 'user.update.me']);
    mockAuthRepo.createRefreshToken.mockResolvedValue({ id: 'rt-001' });
    mockAuthRepo.upsertOAuthProvider.mockResolvedValue(undefined);
    mockUpdateUser.mockResolvedValue(existingUser);
    mockAuditLog.mockResolvedValue(undefined);
  });

  it('returns a valid TokenPair for an existing user', async () => {
    mockFindUserByEmail.mockResolvedValue(existingUser);

    const result = await authService.oauthLogin('google', oauthProfile);

    // TokenPair now includes user and permissions alongside the token fields
    expect(result).toMatchObject({
      accessToken: 'access_token_oauth',
      refreshToken: 'refresh_token_oauth',
      expiresIn: ACCESS_TOKEN_TTL,
    });
  });

  it('creates a new user when email is not found', async () => {
    mockFindUserByEmail.mockResolvedValue(null);
    mockCreateUser.mockResolvedValue({
      ...existingUser,
      id: 'user-new-001',
    });

    const result = await authService.oauthLogin('google', oauthProfile);

    expect(mockCreateUser).toHaveBeenCalledWith(
      expect.objectContaining({
        email: oauthProfile.email,
        passwordHash: null,
        emailVerified: true,
        status: UserStatus.ACTIVE,
      })
    );
    expect(mockEmit).toHaveBeenCalledWith('user.oauth_registered', expect.objectContaining({ email: oauthProfile.email }));
    expect(result.accessToken).toBe('access_token_oauth');
  });

  it('links OAuth provider to existing account without creating a new user', async () => {
    mockFindUserByEmail.mockResolvedValue(existingUser);

    await authService.oauthLogin('google', oauthProfile);

    expect(mockCreateUser).not.toHaveBeenCalled();
    expect(mockAuthRepo.upsertOAuthProvider).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: existingUser.id,
        provider: 'google',
        providerId: oauthProfile.id,
      })
    );
  });

  it('stores a refresh token after successful OAuth login', async () => {
    mockFindUserByEmail.mockResolvedValue(existingUser);

    await authService.oauthLogin('google', oauthProfile);

    expect(mockAuthRepo.createRefreshToken).toHaveBeenCalledWith(
      expect.objectContaining({ userId: existingUser.id })
    );
  });

  it('records an audit log entry on success', async () => {
    mockFindUserByEmail.mockResolvedValue(existingUser);

    await authService.oauthLogin('google', oauthProfile);

    expect(mockAuditLog).toHaveBeenCalledWith(
      'auth.login_success',
      expect.objectContaining({ actorId: existingUser.id })
    );
  });

  it('throws UnauthorizedException for a suspended account', async () => {
    mockFindUserByEmail.mockResolvedValue({ ...existingUser, status: UserStatus.SUSPENDED });

    await expect(authService.oauthLogin('google', oauthProfile)).rejects.toMatchObject({
      statusCode: 401,
    });
  });

  it('throws UnauthorizedException for a banned account', async () => {
    mockFindUserByEmail.mockResolvedValue({ ...existingUser, status: UserStatus.BANNED });

    await expect(authService.oauthLogin('google', oauthProfile)).rejects.toMatchObject({
      statusCode: 401,
    });
  });

  it('works with Facebook provider', async () => {
    mockFindUserByEmail.mockResolvedValue(existingUser);

    const result = await authService.oauthLogin('facebook', oauthProfile);

    expect(mockAuthRepo.upsertOAuthProvider).toHaveBeenCalledWith(
      expect.objectContaining({ provider: 'facebook' })
    );
    expect(result.accessToken).toBe('access_token_oauth');
  });
});
