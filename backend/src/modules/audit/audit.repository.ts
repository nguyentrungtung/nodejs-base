import { prisma } from '@common/db/prisma';
import {
  PaginationQuery,
  PaginatedResult,
  buildPaginatedResult,
  getSkip,
} from '@common/utils/pagination.util';
import { AuditEntry } from './audit.types';

function mapEntry(e: any): AuditEntry {
  return {
    id: e.id,
    actorId: e.actorId ?? null,
    actorEmail: e.actorEmail ?? null,
    action: e.action,
    entityType: e.entityType ?? null,
    entityId: e.entityId ?? null,
    before: e.before ?? null,
    after: e.after ?? null,
    ipAddress: e.ipAddress ?? null,
    userAgent: e.userAgent ?? null,
    correlationId: e.correlationId ?? null,
    createdAt: e.createdAt,
  };
}

export async function createLog(entry: {
  actorId?: string | null;
  actorEmail?: string | null;
  action: string;
  entityType?: string | null;
  entityId?: string | null;
  before?: unknown;
  after?: unknown;
  ipAddress?: string | null;
  userAgent?: string | null;
  correlationId?: string | null;
}): Promise<AuditEntry> {
  const created = await prisma.auditLog.create({
    data: {
      actorId: entry.actorId ?? null,
      actorEmail: entry.actorEmail ?? null,
      action: entry.action,
      entityType: entry.entityType ?? null,
      entityId: entry.entityId ?? null,
      before: entry.before as any,
      after: entry.after as any,
      ipAddress: entry.ipAddress ?? null,
      userAgent: entry.userAgent ?? null,
      correlationId: entry.correlationId ?? null,
    },
  });
  return mapEntry(created);
}

export async function queryLogs(
  filters: {
    actorId?: string;
    entityType?: string;
    entityId?: string;
    action?: string;
    from?: Date;
    to?: Date;
  },
  pagination: PaginationQuery,
): Promise<PaginatedResult<AuditEntry>> {
  const where: Record<string, any> = {};

  if (filters.actorId !== undefined) where['actorId'] = filters.actorId;
  if (filters.entityType !== undefined) where['entityType'] = filters.entityType;
  if (filters.entityId !== undefined) where['entityId'] = filters.entityId;
  if (filters.action !== undefined) where['action'] = filters.action;

  if (filters.from !== undefined || filters.to !== undefined) {
    where['createdAt'] = {};
    if (filters.from !== undefined) where['createdAt']['gte'] = filters.from;
    if (filters.to !== undefined) where['createdAt']['lte'] = filters.to;
  }

  const skip = getSkip(pagination);
  const [rows, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      skip,
      take: pagination.size,
      orderBy: { createdAt: pagination.order ?? 'desc' },
    }),
    prisma.auditLog.count({ where }),
  ]);

  return buildPaginatedResult(rows.map(mapEntry), total, pagination);
}
