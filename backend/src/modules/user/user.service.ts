import { Prisma } from '@prisma/client';
import * as userRepo from './user.repository';
import { hashPassword, verifyPassword } from '@common/utils/hash.util';
import {
  UnauthorizedException,
  NotFoundException,
  ForbiddenException,
  UnprocessableException,
  ConflictException,
} from '@common/exception';
import { prisma } from '@common/db/prisma';
import { UpdateProfileDto, ChangePasswordDto } from './user.schema';
import { PaginationQuery } from '@common/utils/pagination.util';
import { UserContactInfo } from './user.types';

export async function getUserContactInfo(userId: string): Promise<UserContactInfo | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { email: true, phoneNumber: true },
  });
  if (!user) return null;
  return { email: user.email, phone: user.phoneNumber ?? null };
}

export async function getAllActiveUsers(): Promise<Array<{ id: string }>> {
  return prisma.user.findMany({
    where: { status: 'active', deletedAt: null },
    select: { id: true },
  });
}

export async function getUsersByRoleId(roleId: string): Promise<Array<{ id: string }>> {
  const userRoles = await prisma.userRole.findMany({
    where: { roleId },
    select: { userId: true },
  });
  return userRoles.map((ur) => ({ id: ur.userId }));
}

export async function getMyProfile(userId: string) {
  const user = await userRepo.findById(userId);
  if (!user) throw new NotFoundException('User not found');
  return user;
}

export async function updateProfile(userId: string, dto: UpdateProfileDto) {
  const user = await userRepo.findById(userId);
  if (!user) throw new NotFoundException('User not found');
  const result = await userRepo.updateUser(userId, { ...dto, updatedBy: userId });
  try {
    await require('../audit/index').auditLog('user.profile_updated', { actorId: userId, entityType: 'User', entityId: userId });
  } catch {}
  return result;
}

export async function changePassword(userId: string, dto: ChangePasswordDto) {
  const rawUser = await prisma.user.findUnique({
    where: { id: userId },
    select: { passwordHash: true },
  });
  if (!rawUser) throw new NotFoundException('User not found');
  if (!rawUser.passwordHash) {
    throw new UnauthorizedException('This account uses social login and has no password to change');
  }
  const valid = await verifyPassword(dto.currentPassword, rawUser.passwordHash);
  if (!valid) throw new UnauthorizedException('Current password is incorrect');
  const newHash = await hashPassword(dto.newPassword);
  await userRepo.updateUser(userId, { passwordHash: newHash, updatedBy: userId });
  try {
    await require('../audit/index').auditLog('user.password_changed', { actorId: userId, entityType: 'User', entityId: userId });
  } catch {}
}

export async function getMySessions(userId: string) {
  return prisma.refreshToken.findMany({
    where: {
      userId,
      revokedAt: null,
      expiresAt: { gt: new Date() },
    },
    select: {
      id: true,
      deviceInfo: true,
      ipAddress: true,
      createdAt: true,
      expiresAt: true,
    },
    orderBy: { createdAt: 'desc' },
  });
}

export async function revokeSession(userId: string, sessionId: string) {
  const token = await prisma.refreshToken.findUnique({ where: { id: sessionId } });
  if (!token) throw new NotFoundException('Session not found');
  if (token.userId !== userId) throw new ForbiddenException("Cannot revoke another user's session");
  await prisma.refreshToken.update({
    where: { id: sessionId },
    data: { revokedAt: new Date() },
  });
}

export async function listUsers(query: PaginationQuery & { search?: string }) {
  return userRepo.listUsers(query);
}

export async function getUserById(userId: string) {
  const user = await userRepo.findById(userId);
  if (!user) throw new NotFoundException('User not found');
  return user;
}

export async function updateUserStatus(userId: string, status: string, actorId: string) {
  const user = await userRepo.findById(userId);
  if (!user) throw new NotFoundException('User not found');
  await userRepo.updateStatus(userId, status, actorId);
  try {
    await require('../audit/index').auditLog('user.status_changed', { actorId: actorId, entityType: 'User', entityId: userId });
  } catch {}
}

export async function adminCreateUser(
  dto: {
    email: string;
    password?: string;
    temporaryPassword?: string;
    firstName: string;
    lastName: string;
    username?: string | null;
    phoneNumber?: string | null;
    address?: string | null;
    city?: string | null;
    country?: string | null;
    ranking?: string | null;
    points?: number;
    roleIds?: string[];
    roleId?: string;
    status?: string;
  },
  actorId: string,
) {
  const password = dto.password ?? dto.temporaryPassword;
  if (!password) throw new UnprocessableException('password', 'Password is required');
  const passwordHash = await hashPassword(password);
  const roleIds = dto.roleIds ?? (dto.roleId ? [dto.roleId] : []);
  let user: Awaited<ReturnType<typeof userRepo.createUser>>;
  try {
    user = await userRepo.createUser({
    email: dto.email,
    passwordHash,
    firstName: dto.firstName,
    lastName: dto.lastName,
    username: dto.username,
    phoneNumber: dto.phoneNumber,
    address: dto.address,
    city: dto.city,
    country: dto.country,
    ranking: dto.ranking,
    points: dto.points,
    status: dto.status,
    emailVerified: true,
    createdBy: actorId,
  });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      throw new ConflictException('EMAIL_ALREADY_EXISTS', 'Email already in use');
    }
    throw err;
  }
  if (roleIds.length > 0) {
    await prisma.userRole.createMany({
      data: roleIds.map((roleId) => ({ userId: user.id, roleId, assignedBy: actorId })),
      skipDuplicates: true,
    });
  }
  try {
    await require('../audit/index').auditLog('user.created', { actorId, entityType: 'User', entityId: user.id });
  } catch {}
  return user;
}

export async function adminUpdateUser(
  userId: string,
  dto: {
    firstName?: string;
    lastName?: string;
    displayName?: string;
    username?: string | null;
    phoneNumber?: string | null;
    address?: string | null;
    city?: string | null;
    country?: string | null;
    ranking?: string | null;
    points?: number;
    locale?: string;
    timezone?: string;
    roleIds?: string[];
    roleId?: string;
    status?: string;
  },
  actorId: string,
) {
  const user = await userRepo.findById(userId);
  if (!user) throw new NotFoundException('User not found');

  // Only pass fields that exist in the User schema to avoid Prisma unknown-field errors
  const updated = await userRepo.updateUser(userId, {
    ...(dto.firstName !== undefined && { firstName: dto.firstName }),
    ...(dto.lastName !== undefined && { lastName: dto.lastName }),
    ...(dto.displayName !== undefined && { displayName: dto.displayName }),
    ...(dto.username !== undefined && { username: dto.username }),
    ...(dto.phoneNumber !== undefined && { phoneNumber: dto.phoneNumber }),
    ...(dto.address !== undefined && { address: dto.address }),
    ...(dto.city !== undefined && { city: dto.city }),
    ...(dto.country !== undefined && { country: dto.country }),
    ...(dto.ranking !== undefined && { ranking: dto.ranking }),
    ...(dto.points !== undefined && { points: dto.points }),
    ...(dto.locale !== undefined && { locale: dto.locale }),
    ...(dto.timezone !== undefined && { timezone: dto.timezone }),
    updatedBy: actorId,
  });

  // Accept both roleId (singular from frontend) and roleIds (array)
  const roleIds = dto.roleIds ?? (dto.roleId ? [dto.roleId] : undefined);
  if (roleIds !== undefined) {
    await prisma.userRole.deleteMany({ where: { userId } });
    if (roleIds.length > 0) {
      await prisma.userRole.createMany({
        data: roleIds.map((roleId) => ({ userId, roleId, assignedBy: actorId })),
        skipDuplicates: true,
      });
    }
  }

  // Status is a separate concern — update only when provided
  if (dto.status !== undefined) {
    await userRepo.updateStatus(userId, dto.status, actorId);
  }

  try {
    await require('../audit/index').auditLog('user.updated', { actorId, entityType: 'User', entityId: userId });
  } catch {}
  return updated;
}

export async function unlockUser(userId: string, actorId: string): Promise<void> {
  const { totpRepository } = require('../auth/totp/totp.repository') as typeof import('../auth/totp/totp.repository');
  await totpRepository.clearUserLock(userId);
  try {
    await require('../audit/index').auditLog('auth.account_unlocked', { actorId, entityType: 'User', entityId: userId });
  } catch {}
}

export async function forceDisable2FA(adminId: string, userId: string): Promise<void> {
  const { totpService } = require('../auth/totp/totp.service') as typeof import('../auth/totp/totp.service');
  await totpService.adminDisable(userId);
  try {
    await require('../audit/index').auditLog('auth.2fa_admin_disabled', { actorId: adminId, entityType: 'User', entityId: userId });
  } catch {}
}

export async function adminDeleteUser(userId: string, actorId: string) {
  const user = await userRepo.findById(userId);
  if (!user) throw new NotFoundException('User not found');
  if (userId === actorId) throw new ForbiddenException('Cannot delete your own account');

  // P34 delete pipeline (soft-delete variant):
  // Step 1: Revoke all active sessions — prevent stale tokens from authenticating after deletion
  await prisma.refreshToken.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  // Step 2: Remove device tokens — stop push notifications to deleted user
  await prisma.deviceToken.deleteMany({ where: { userId } });
  // Step 3: Remove OAuth providers — release unique email/social constraints
  await prisma.oAuthProvider.deleteMany({ where: { userId } });
  // Step 4: Remove TOTP secret & backup codes (delete child backup codes first due to Restrict constraint)
  await prisma.totpBackupCode.deleteMany({ where: { userId } });
  await prisma.userTotpSecret.deleteMany({ where: { userId } });
  // Step 5: Soft-delete the user record
  await prisma.user.update({
    where: { id: userId },
    data: { deletedAt: new Date(), updatedBy: actorId },
  });

  try {
    await require('../audit/index').auditLog('user.deleted', { actorId, entityType: 'User', entityId: userId });
  } catch {}
}
