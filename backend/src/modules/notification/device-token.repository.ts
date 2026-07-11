import { prisma } from '@common/db/prisma';

export type DeviceTokenRecord = {
  id: string;
  userId: string;
  token: string;
  platform: string;
  deviceId: string | null;
  createdAt: Date;
};

export async function upsertToken(
  userId: string,
  token: string,
  platform: string,
  deviceId?: string,
): Promise<DeviceTokenRecord> {
  return prisma.deviceToken.upsert({
    where: { token },
    update: { userId, platform, deviceId: deviceId ?? null, updatedBy: userId },
    create: { userId, token, platform, deviceId: deviceId ?? null, createdBy: userId },
    select: { id: true, userId: true, token: true, platform: true, deviceId: true, createdAt: true },
  });
}

export async function findTokensByUserId(userId: string): Promise<DeviceTokenRecord[]> {
  return prisma.deviceToken.findMany({
    where: { userId },
    select: { id: true, userId: true, token: true, platform: true, deviceId: true, createdAt: true },
    orderBy: { createdAt: 'desc' },
  });
}

export async function deleteByToken(token: string): Promise<void> {
  await prisma.deviceToken.deleteMany({ where: { token } });
}

export async function deleteByUserIdAndToken(userId: string, token: string): Promise<void> {
  await prisma.deviceToken.deleteMany({ where: { userId, token } });
}
