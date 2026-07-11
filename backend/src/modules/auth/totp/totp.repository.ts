import { prisma } from '../../../common/db/prisma';

export const totpRepository = {
  async findSecretByUserId(userId: string) {
    return prisma.userTotpSecret.findUnique({ where: { userId } });
  },

  async upsertSecret(userId: string, encryptedSecret: string) {
    return prisma.userTotpSecret.upsert({
      where: { userId },
      create: { userId, secret: encryptedSecret, enabled: false },
      update: { secret: encryptedSecret, enabled: false, enabledAt: null },
    });
  },

  async enableSecret(userId: string) {
    return prisma.userTotpSecret.update({
      where: { userId },
      data: { enabled: true, enabledAt: new Date() },
    });
  },

  async deleteSecret(userId: string) {
    return prisma.userTotpSecret.deleteMany({ where: { userId } });
  },

  async createBackupCodes(totpId: string, userId: string, codeHashes: string[]) {
    return prisma.totpBackupCode.createMany({
      data: codeHashes.map((codeHash) => ({ totpId, userId, codeHash })),
    });
  },

  async deleteBackupCodes(totpId: string) {
    return prisma.totpBackupCode.deleteMany({ where: { totpId } });
  },

  async findUnusedBackupCode(userId: string, codeHash: string) {
    return prisma.totpBackupCode.findFirst({
      where: { userId, codeHash, usedAt: null },
    });
  },

  async markBackupCodeUsed(id: string) {
    return prisma.totpBackupCode.update({
      where: { id },
      data: { usedAt: new Date() },
    });
  },

  async recordLoginAttempt(userId: string, ipAddress: string, success: boolean) {
    return prisma.loginAttempt.create({
      data: { userId, ipAddress, success },
    });
  },

  async countRecentFailedAttempts(userId: string, since: Date) {
    return prisma.loginAttempt.count({
      where: { userId, success: false, createdAt: { gte: since } },
    });
  },

  async lockUser(userId: string, until: Date) {
    return prisma.user.update({
      where: { id: userId },
      data: { lockedUntil: until },
    });
  },

  async clearUserLock(userId: string) {
    return prisma.user.update({
      where: { id: userId },
      data: { lockedUntil: null },
    });
  },
};
