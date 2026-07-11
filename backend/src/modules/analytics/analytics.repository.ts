import { prisma } from '../../common/db/prisma';

// ─── User registrations ───────────────────────────────────────────────────────

export async function getUserRegistrationTrend(
  from: Date,
  to: Date
): Promise<{ date: Date; count: bigint }[]> {
  return prisma.$queryRaw<{ date: Date; count: bigint }[]>`
    SELECT DATE_TRUNC('day', created_at) AS date, COUNT(*) AS count
    FROM tbl_users
    WHERE created_at >= ${from} AND created_at < ${to}
      AND deleted_at IS NULL
    GROUP BY 1
    ORDER BY 1
  `;
}

export async function getUserActivityReport(from: Date, to: Date): Promise<{ date: Date; count: bigint }[]> {
  return getUserRegistrationTrend(from, to);
}

export async function getTotalUserCount(): Promise<number> {
  return prisma.user.count({ where: { deletedAt: null } });
}

// ─── Storage ──────────────────────────────────────────────────────────────────

export async function getStorageByCategory(): Promise<{ mimeType: string; totalBytes: bigint }[]> {
  return prisma.$queryRaw<{ mimeType: string; totalBytes: bigint }[]>`
    SELECT mime_type AS "mimeType", SUM(size_bytes) AS "totalBytes"
    FROM tbl_files
    WHERE deleted_at IS NULL
    GROUP BY mime_type
  `;
}

export async function getStorageReport(
  from: Date,
  to: Date
): Promise<{ mimeType: string; totalBytes: bigint }[]> {
  return prisma.$queryRaw<{ mimeType: string; totalBytes: bigint }[]>`
    SELECT mime_type AS "mimeType", SUM(size_bytes) AS "totalBytes"
    FROM tbl_files
    WHERE deleted_at IS NULL
      AND created_at >= ${from} AND created_at < ${to}
    GROUP BY mime_type
  `;
}

// ─── Jobs ─────────────────────────────────────────────────────────────────────

export async function getJobCountsByStatus(): Promise<{ status: string; count: bigint }[]> {
  // BullMQ stores jobs in Redis — no DB table exists in this project.
  // Returning stub data. TODO: implement once BullMQ job history is persisted to DB.
  return [
    { status: 'completed', count: 0n },
    { status: 'failed', count: 0n },
    { status: 'waiting', count: 0n },
  ];
}

export async function getJobsReport(
  _from: Date,
  _to: Date
): Promise<{ status: string; count: bigint }[]> {
  return getJobCountsByStatus();
}

// ─── Notifications ────────────────────────────────────────────────────────────

export async function getNotificationsByChannel(): Promise<{ channel: string; count: bigint }[]> {
  return prisma.$queryRaw<{ channel: string; count: bigint }[]>`
    SELECT channel, COUNT(*) AS count
    FROM tbl_notifications
    GROUP BY channel
    ORDER BY count DESC
  `;
}

export async function getNotificationsReport(
  from: Date,
  to: Date
): Promise<{ channel: string; count: bigint }[]> {
  return prisma.$queryRaw<{ channel: string; count: bigint }[]>`
    SELECT channel, COUNT(*) AS count
    FROM tbl_notifications
    WHERE created_at >= ${from} AND created_at < ${to}
    GROUP BY channel
    ORDER BY count DESC
  `;
}

// ─── KPI metrics ──────────────────────────────────────────────────────────────

export async function getKPIMetrics(): Promise<{
  totalUsers: number;
  totalUsersLastWeek: number;
  totalStorageBytes: bigint;
  totalStorageBytesLastWeek: bigint;
  notificationsLast24h: number;
  notificationsPrev24h: number;
  jobSuccessRate: number;
  jobSuccessRatePrev24h: number;
}> {
  const now = new Date();
  const weekAgo = new Date(now.getTime() - 7 * 86_400_000);

  const oneDayAgo = new Date(now.getTime() - 86_400_000);
  const twoDaysAgo = new Date(now.getTime() - 2 * 86_400_000);

  const [
    totalUsers,
    totalUsersLastWeek,
    storageRows,
    storageLastWeekRows,
    notifLast24h,
    notifPrev24h,
  ] = await Promise.all([
    prisma.user.count({ where: { deletedAt: null } }),
    prisma.user.count({ where: { deletedAt: null, createdAt: { lt: weekAgo } } }),
    prisma.$queryRaw<{ total: bigint }[]>`SELECT COALESCE(SUM(size_bytes),0) AS total FROM tbl_files WHERE deleted_at IS NULL`,
    prisma.$queryRaw<{ total: bigint }[]>`SELECT COALESCE(SUM(size_bytes),0) AS total FROM tbl_files WHERE deleted_at IS NULL AND created_at < ${weekAgo}`,
    prisma.notification.count({ where: { createdAt: { gte: oneDayAgo } } }),
    prisma.notification.count({ where: { createdAt: { gte: twoDaysAgo, lt: oneDayAgo } } }),
  ]);

  return {
    totalUsers,
    totalUsersLastWeek,
    totalStorageBytes: storageRows[0]?.total ?? 0n,
    totalStorageBytesLastWeek: storageLastWeekRows[0]?.total ?? 0n,
    notificationsLast24h: notifLast24h,
    notificationsPrev24h: notifPrev24h,
    jobSuccessRate: 0,
    jobSuccessRatePrev24h: 0,
  };
}

// ─── Audit activity ───────────────────────────────────────────────────────────

export async function getAuditActivity(
  from: Date,
  to: Date,
  action?: string
): Promise<{ date: Date; count: bigint }[]> {
  if (action) {
    return prisma.$queryRaw<{ date: Date; count: bigint }[]>`
      SELECT DATE_TRUNC('day', created_at) AS date, COUNT(*) AS count
      FROM tbl_audit_logs
      WHERE created_at >= ${from} AND created_at < ${to}
        AND action = ${action}
      GROUP BY 1
      ORDER BY 1
    `;
  }
  return prisma.$queryRaw<{ date: Date; count: bigint }[]>`
    SELECT DATE_TRUNC('day', created_at) AS date, COUNT(*) AS count
    FROM tbl_audit_logs
    WHERE created_at >= ${from} AND created_at < ${to}
    GROUP BY 1
    ORDER BY 1
  `;
}
