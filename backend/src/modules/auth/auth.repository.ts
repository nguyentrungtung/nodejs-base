import { prisma } from '../../common/db/prisma';
import { addHoursFromNow, addMinutesFromNow } from '../../common/utils/date.util';
import { REFRESH_TOKEN_TTL, EMAIL_VERIFICATION_EXPIRY_HOURS, PASSWORD_RESET_EXPIRY_MINUTES } from '../../common/constants/security.constant';

export const authRepository = {
  async createRefreshToken(data: {
    userId: string;
    tokenHash: string;
    deviceInfo?: string;
    ipAddress?: string;
  }) {
    const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL * 1000);
    return prisma.refreshToken.create({
      data: {
        userId: data.userId,
        tokenHash: data.tokenHash,
        deviceInfo: data.deviceInfo,
        ipAddress: data.ipAddress,
        expiresAt,
      },
    });
  },

  async findRefreshTokenByHash(tokenHash: string) {
    return prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });
  },

  async revokeRefreshToken(id: string) {
    return prisma.refreshToken.update({
      where: { id },
      data: { revokedAt: new Date() },
    });
  },

  async revokeAllUserRefreshTokens(userId: string) {
    return prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  },

  async findActiveRefreshTokensByUser(userId: string) {
    return prisma.refreshToken.findMany({
      where: {
        userId,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
    });
  },

  async createPasswordReset(userId: string, tokenHash: string) {
    const expiresAt = addMinutesFromNow(PASSWORD_RESET_EXPIRY_MINUTES);
    // Invalidate previous resets
    await prisma.passwordReset.updateMany({
      where: { userId, usedAt: null },
      data: { usedAt: new Date() },
    });
    return prisma.passwordReset.create({
      data: { userId, tokenHash, expiresAt },
    });
  },

  async findPasswordResetByHash(tokenHash: string) {
    return prisma.passwordReset.findUnique({
      where: { tokenHash },
      include: { user: true },
    });
  },

  async markPasswordResetUsed(id: string) {
    return prisma.passwordReset.update({
      where: { id },
      data: { usedAt: new Date() },
    });
  },

  async createEmailVerification(userId: string, tokenHash: string) {
    const expiresAt = addHoursFromNow(EMAIL_VERIFICATION_EXPIRY_HOURS);
    // Invalidate previous verifications
    await prisma.emailVerification.updateMany({
      where: { userId, verifiedAt: null },
      data: { verifiedAt: new Date() },
    });
    return prisma.emailVerification.create({
      data: { userId, tokenHash, expiresAt },
    });
  },

  async findEmailVerificationByHash(tokenHash: string) {
    return prisma.emailVerification.findUnique({
      where: { tokenHash },
      include: { user: true },
    });
  },

  async markEmailVerified(id: string) {
    return prisma.emailVerification.update({
      where: { id },
      data: { verifiedAt: new Date() },
    });
  },

  async upsertOAuthProvider(data: {
    userId: string;
    provider: string;
    providerId: string;
    accessToken?: string;
    refreshToken?: string;
    expiresAt?: Date;
  }) {
    return prisma.oAuthProvider.upsert({
      where: {
        provider_providerId: {
          provider: data.provider,
          providerId: data.providerId,
        },
      },
      create: {
        userId: data.userId,
        provider: data.provider,
        providerId: data.providerId,
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
        expiresAt: data.expiresAt,
      },
      update: {
        userId: data.userId,
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
        expiresAt: data.expiresAt,
      },
    });
  },

  async findOAuthProvider(provider: string, providerId: string) {
    return prisma.oAuthProvider.findUnique({
      where: {
        provider_providerId: { provider, providerId },
      },
    });
  },

  async deleteExpiredAndRevokedRefreshTokens(before: Date): Promise<number> {
    const result = await prisma.refreshToken.deleteMany({
      where: {
        OR: [
          { expiresAt: { lt: before } },
          { revokedAt: { lt: before } },
        ],
      },
    });
    return result.count;
  },
};
