export const AuditAction = {
  auth: {
    login_success: 'auth.login_success',
    login_failed: 'auth.login_failed',
    password_reset: 'auth.password_reset',
    email_verified: 'auth.email_verified',
    logout: 'auth.logout',
  },
  user: {
    profile_updated: 'user.profile_updated',
    password_changed: 'user.password_changed',
    status_changed: 'user.status_changed',
    deleted: 'user.deleted',
  },
  role: {
    created: 'role.created',
    updated: 'role.updated',
    deleted: 'role.deleted',
    assigned_to_user: 'role.assigned_to_user',
  },
  permission: {
    assigned: 'permission.assigned',
    revoked: 'permission.revoked',
  },
} as const;

export type AuditActionValue = typeof AuditAction[keyof typeof AuditAction][keyof typeof AuditAction[keyof typeof AuditAction]];

export type AuditEntry = {
  id: string;
  actorId: string | null;
  actorEmail: string | null;
  action: string;
  entityType: string | null;
  entityId: string | null;
  before: unknown;
  after: unknown;
  ipAddress: string | null;
  userAgent: string | null;
  correlationId: string | null;
  createdAt: Date;
};
