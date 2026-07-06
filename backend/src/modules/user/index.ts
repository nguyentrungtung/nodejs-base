import { prisma } from '@common/db/prisma';
import { findById, findByEmail, createUser, updateUser, updateStatus } from './user.repository';
export type { UserContactInfo } from './user.types';
export { getUserContactInfo, getAllActiveUsers, getUsersByRoleId } from './user.service';

export async function getUserById(id: string) {
  return findById(id);
}

export async function getUserStorageUsed(userId: string): Promise<bigint> {
  const user = await prisma.user.findFirst({
    where: { id: userId },
    select: { storageUsedBytes: true },
  });
  return user?.storageUsedBytes ?? BigInt(0);
}

export async function incrementUserStorage(userId: string, bytes: number): Promise<void> {
  await prisma.user.update({
    where: { id: userId },
    data: { storageUsedBytes: { increment: BigInt(bytes) } },
  });
}

export async function decrementUserStorage(userId: string, bytes: number): Promise<void> {
  const user = await prisma.user.findFirst({
    where: { id: userId },
    select: { storageUsedBytes: true },
  });
  const current = user?.storageUsedBytes ?? BigInt(0);
  const newVal = current - BigInt(bytes);
  await prisma.user.update({
    where: { id: userId },
    data: { storageUsedBytes: newVal < BigInt(0) ? BigInt(0) : newVal },
  });
}

export async function checkEmailExists(email: string): Promise<boolean> {
  const user = await findByEmail(email);
  return user !== null;
}

export async function findUserByEmail(email: string) {
  return findByEmail(email);
}

export { createUser } from './user.repository';
export { updateUser } from './user.repository';

export async function deactivateUser(userId: string, updatedBy?: string): Promise<void> {
  await updateStatus(userId, 'inactive', updatedBy);
}

export async function reactivateUser(userId: string, updatedBy?: string): Promise<void> {
  await updateStatus(userId, 'active', updatedBy);
}
