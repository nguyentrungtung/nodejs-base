import { prisma } from '@common/db/prisma';

export type BroadcastSummary = {
  id: string;
  title: string;
  body: string;
  channels: string[];
  targetScope: string;
  targetRoleId: string | null;
  type: string;
  status: string;
  recipientCount: number | null;
  sentCount: number;
  startedAt: Date | null;
  completedAt: Date | null;
  createdAt: Date;
};

function mapBroadcast(b: {
  id: string;
  title: string;
  body: string;
  channels: string[];
  targetScope: string;
  targetRoleId: string | null;
  type: string;
  status: string;
  recipientCount: number | null;
  sentCount: number;
  startedAt: Date | null;
  completedAt: Date | null;
  createdAt: Date;
}): BroadcastSummary {
  return {
    id: b.id,
    title: b.title,
    body: b.body,
    channels: b.channels,
    targetScope: b.targetScope,
    targetRoleId: b.targetRoleId,
    type: b.type,
    status: b.status,
    recipientCount: b.recipientCount,
    sentCount: b.sentCount,
    startedAt: b.startedAt,
    completedAt: b.completedAt,
    createdAt: b.createdAt,
  };
}

const SELECT = {
  id: true,
  title: true,
  body: true,
  channels: true,
  targetScope: true,
  targetRoleId: true,
  type: true,
  status: true,
  recipientCount: true,
  sentCount: true,
  startedAt: true,
  completedAt: true,
  createdAt: true,
} as const;

export async function createBroadcast(dto: {
  title: string;
  body: string;
  channels: string[];
  targetScope: string;
  targetRoleId?: string | null;
  type: string;
  createdBy?: string;
}): Promise<BroadcastSummary> {
  const record = await prisma.broadcastNotification.create({
    data: {
      title: dto.title,
      body: dto.body,
      channels: dto.channels,
      targetScope: dto.targetScope,
      targetRoleId: dto.targetRoleId ?? null,
      type: dto.type,
      status: 'pending',
      createdBy: dto.createdBy,
    },
    select: SELECT,
  });
  return mapBroadcast(record);
}

export async function findById(id: string): Promise<BroadcastSummary | null> {
  const record = await prisma.broadcastNotification.findUnique({
    where: { id },
    select: SELECT,
  });
  return record ? mapBroadcast(record) : null;
}

export async function updateStatus(
  id: string,
  status: string,
  opts?: { startedAt?: Date; completedAt?: Date },
): Promise<void> {
  await prisma.broadcastNotification.update({
    where: { id },
    data: {
      status,
      ...(opts?.startedAt ? { startedAt: opts.startedAt } : {}),
      ...(opts?.completedAt ? { completedAt: opts.completedAt } : {}),
    },
  });
}

export async function setRecipientCount(id: string, count: number): Promise<void> {
  await prisma.broadcastNotification.update({
    where: { id },
    data: { recipientCount: count },
  });
}

export async function incrementSentCount(id: string, delta: number): Promise<void> {
  await prisma.broadcastNotification.update({
    where: { id },
    data: { sentCount: { increment: delta } },
  });
}
