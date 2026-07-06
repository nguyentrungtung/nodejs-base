// Typed domain event map — add new events here as you add modules

export interface DomainEvents {
  'user.registered': { userId: string; email: string; firstName: string };
  'user.verified': { userId: string; email: string };
  'user.status_changed': { userId: string; oldStatus: string; newStatus: string };
  'role.created': { roleId: string; code: string; name: string; createdBy: string };
  'role.updated': { roleId: string; changes: Record<string, unknown> };
  'role.deleted': { roleId: string; code: string };
  'role.assigned': { userId: string; roleId: string; assignedBy: string };
  'role.revoked': { userId: string; roleId: string; revokedBy: string };
  'permission.assigned': { roleId: string; permissionIds: string[]; assignedBy: string };
  'setting.updated': { key: string; oldValue: unknown; newValue: unknown; updatedBy: string };
  'file.uploaded': { fileId: string; uploadedBy: string; mimeType: string };
  'notification.created': { notificationId: string; userId: string; type: string };
  'password.reset': { userId: string; email: string };
  'email.verified': { userId: string; email: string };
  'user.oauth_registered': { userId: string; email: string; firstName: string; provider: 'google' | 'facebook' };
  'email-template.created': { templateId: string; slug: string };
  'email-template.updated': { templateId: string; slug: string };
  'email-template.deleted': { templateId: string; slug: string };

  // Webhook-triggering business events
  'order.confirmed':  { orderId: string; customerId: string; totalAmount: number };
  'order.shipped':    { orderId: string; trackingNumber?: string; carrier?: string };
  'order.delivered':  { orderId: string; deliveredAt: string };
  'order.cancelled':  { orderId: string; reason?: string; cancelledBy: string };
  'user.created':     { userId: string; email: string; firstName: string };
  'payment.received': { paymentId: string; orderId: string; amount: number; currency: string };

  // Event-calendar: fired when a new reminder is created for a user
  'event.notification.due': {
    userId: string;
    eventId: string;
    eventTitle: string;
    eventDate: string;
    triggerType: 'day_of' | 'advance';
  };

  // Storage quota tracking
  'storage.used': { userId: string; bytes: number };
  'storage.freed': { userId: string; bytes: number };
}
