import * as auditRepo from './audit.repository';
import { PaginationQuery } from '@common/utils/pagination.util';
import type { Request } from 'express';

export async function log(
  action: string,
  options: {
    entityType?: string;
    entityId?: string;
    before?: unknown;
    after?: unknown;
    actorId?: string | null;
    actorEmail?: string | null;
    req?: Request;
  } = {},
): Promise<void> {
  await auditRepo.createLog({
    actorId: options.actorId,
    actorEmail: options.actorEmail,
    action,
    entityType: options.entityType,
    entityId: options.entityId,
    before: options.before as any,
    after: options.after as any,
    ipAddress: options.req?.ip ?? null,
    userAgent: options.req?.headers['user-agent'] ?? null,
    correlationId: (options.req as any)?.correlationId ?? null,
  });
}

export async function withAudit<T>(
  action: string,
  entityId: string,
  fn: () => Promise<T>,
  options: { actorId?: string; entityType?: string; req?: Request } = {},
): Promise<T> {
  const result = await fn();
  await log(action, {
    entityType: options.entityType,
    entityId,
    actorId: options.actorId,
    req: options.req,
    after: result as unknown,
  });
  return result;
}

export async function queryLogs(
  filters: {
    actorId?: string;
    entityType?: string;
    entityId?: string;
    action?: string;
    from?: string;
    to?: string;
  },
  pagination: PaginationQuery,
) {
  return auditRepo.queryLogs(
    {
      ...filters,
      from: filters.from ? new Date(filters.from) : undefined,
      to: filters.to ? new Date(filters.to) : undefined,
    },
    pagination,
  );
}
