// Mock dependencies before any imports
jest.mock('../../src/modules/user/user.repository', () => ({
  findById: jest.fn(),
  findByEmail: jest.fn(),
  updateUser: jest.fn(),
  listUsers: jest.fn(),
  updateStatus: jest.fn(),
}));
jest.mock('@common/utils/hash.util', () => ({
  hashPassword: jest.fn(),
  verifyPassword: jest.fn(),
}));
jest.mock('@common/db/prisma', () => ({
  prisma: {
    user: { findUnique: jest.fn() },
    refreshToken: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
  },
}));

// Import mocked modules for type-safe access
import * as userRepo from '../../src/modules/user/user.repository';
import * as hashUtil from '@common/utils/hash.util';
import { prisma } from '@common/db/prisma';

const mockFindById = userRepo.findById as jest.MockedFunction<typeof userRepo.findById>;
const mockUpdateUser = userRepo.updateUser as jest.MockedFunction<typeof userRepo.updateUser>;
const mockVerifyPassword = hashUtil.verifyPassword as jest.MockedFunction<typeof hashUtil.verifyPassword>;
const mockHashPassword = hashUtil.hashPassword as jest.MockedFunction<typeof hashUtil.hashPassword>;
const mockFindUnique = (prisma.user.findUnique as jest.Mock);
const mockTokenFindMany = (prisma.refreshToken.findMany as jest.Mock);
const mockTokenFindUnique = (prisma.refreshToken.findUnique as jest.Mock);
const mockTokenUpdate = (prisma.refreshToken.update as jest.Mock);

// Use relative import to avoid alias resolution issues in Jest
import * as userService from '../../src/modules/user/user.service';

const MOCK_USER = {
  id: 'user-123',
  email: 'test@example.com',
  firstName: 'Test',
  lastName: 'User',
  displayName: null,
  username: null,
  lastLoginAt: null,
  roles: [],
  ranking: null,
  points: 0,
  status: 'active',
  emailVerified: true,
  locale: 'en',
  timezone: 'UTC',
  avatarFileId: null,
  avatarUrl: null,
  hasPassword: true,
  linkedProviders: [],
  phoneNumber: null,
  address: null,
  city: null,
  country: null,
  createdAt: new Date(),
};

beforeEach(() => {
  jest.clearAllMocks();
});

describe('UserService', () => {
  describe('getMyProfile', () => {
    it('returns user profile when user exists', async () => {
      mockFindById.mockResolvedValue(MOCK_USER);
      const result = await userService.getMyProfile('user-123');
      expect(result).toEqual(MOCK_USER);
      expect(mockFindById).toHaveBeenCalledWith('user-123');
    });

    it('throws NotFoundException when user does not exist', async () => {
      mockFindById.mockResolvedValue(null);
      await expect(userService.getMyProfile('nonexistent')).rejects.toThrow('User not found');
    });
  });

  describe('updateProfile', () => {
    it('updates and returns updated user profile', async () => {
      mockFindById.mockResolvedValue(MOCK_USER);
      const updatedUser = { ...MOCK_USER, firstName: 'Updated' };
      mockUpdateUser.mockResolvedValue(updatedUser);

      const dto = { firstName: 'Updated' };
      const result = await userService.updateProfile('user-123', dto);

      expect(result).toEqual(updatedUser);
      expect(mockUpdateUser).toHaveBeenCalledWith('user-123', expect.objectContaining({ firstName: 'Updated', updatedBy: 'user-123' }));
    });

    it('throws NotFoundException when user does not exist', async () => {
      mockFindById.mockResolvedValue(null);
      await expect(userService.updateProfile('nonexistent', {})).rejects.toThrow('User not found');
    });
  });

  describe('changePassword', () => {
    it('throws UnauthorizedException when current password is wrong', async () => {
      mockFindUnique.mockResolvedValue({ passwordHash: 'hash123' });
      mockVerifyPassword.mockResolvedValue(false);

      await expect(
        userService.changePassword('user-123', { currentPassword: 'wrong', newPassword: 'New@1234' })
      ).rejects.toThrow('Current password is incorrect');
    });

    it('updates password hash when current password is correct', async () => {
      mockFindUnique.mockResolvedValue({ passwordHash: 'hash123' });
      mockVerifyPassword.mockResolvedValue(true);
      mockHashPassword.mockResolvedValue('newhash');
      mockUpdateUser.mockResolvedValue(MOCK_USER);

      await userService.changePassword('user-123', { currentPassword: 'Old@1234', newPassword: 'New@1234' });

      expect(mockHashPassword).toHaveBeenCalledWith('New@1234');
      expect(mockUpdateUser).toHaveBeenCalledWith('user-123', expect.objectContaining({ passwordHash: 'newhash' }));
    });

    it('throws NotFoundException when user does not exist', async () => {
      mockFindUnique.mockResolvedValue(null);
      await expect(
        userService.changePassword('nonexistent', { currentPassword: 'Old@1234', newPassword: 'New@1234' })
      ).rejects.toThrow('User not found');
    });
  });

  describe('getMySessions', () => {
    it('returns active non-revoked sessions', async () => {
      const sessions = [
        { id: 'session-1', deviceInfo: 'Chrome', ipAddress: '127.0.0.1', createdAt: new Date(), expiresAt: new Date(Date.now() + 86400000) },
      ];
      mockTokenFindMany.mockResolvedValue(sessions);

      const result = await userService.getMySessions('user-123');
      expect(result).toEqual(sessions);
      expect(mockTokenFindMany).toHaveBeenCalledWith(expect.objectContaining({
        where: expect.objectContaining({ userId: 'user-123', revokedAt: null }),
      }));
    });
  });

  describe('revokeSession', () => {
    it('revokes session when it belongs to the user', async () => {
      mockTokenFindUnique.mockResolvedValue({ id: 'session-1', userId: 'user-123' });
      mockTokenUpdate.mockResolvedValue({});

      await userService.revokeSession('user-123', 'session-1');
      expect(mockTokenUpdate).toHaveBeenCalledWith(expect.objectContaining({
        where: { id: 'session-1' },
        data: expect.objectContaining({ revokedAt: expect.any(Date) }),
      }));
    });

    it('throws ForbiddenException when session belongs to a different user', async () => {
      mockTokenFindUnique.mockResolvedValue({ id: 'session-1', userId: 'other-user' });

      await expect(userService.revokeSession('user-123', 'session-1')).rejects.toThrow(
        "Cannot revoke another user's session"
      );
      expect(mockTokenUpdate).not.toHaveBeenCalled();
    });

    it('throws NotFoundException when session does not exist', async () => {
      mockTokenFindUnique.mockResolvedValue(null);
      await expect(userService.revokeSession('user-123', 'nonexistent')).rejects.toThrow('Session not found');
    });
  });
});
