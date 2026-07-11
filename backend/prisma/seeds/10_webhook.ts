import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const PERMISSIONS = [
  { code: 'webhook.view',           module: 'webhook',     description: 'View outbound webhooks and delivery logs' },
  { code: 'webhook.create',         module: 'webhook',     description: 'Create outbound webhook endpoints' },
  { code: 'webhook.update',         module: 'webhook',     description: 'Edit or toggle outbound webhook endpoints' },
  { code: 'webhook.delete',         module: 'webhook',     description: 'Delete outbound webhook endpoints' },
  { code: 'webhook.resend',         module: 'webhook',     description: 'Manually resend a failed webhook delivery' },
  { code: 'webhook.channel.view',   module: 'webhook',     description: 'View inbound channels and event logs' },
  { code: 'webhook.channel.create', module: 'webhook',     description: 'Create inbound webhook channels' },
  { code: 'webhook.channel.update', module: 'webhook',     description: 'Edit inbound channels / rotate secrets' },
  { code: 'webhook.channel.delete', module: 'webhook',     description: 'Delete inbound webhook channels' },
  { code: 'integration.view',       module: 'integration', description: 'View marketplace integrations' },
  { code: 'integration.connect',    module: 'integration', description: 'Connect marketplace integrations' },
  { code: 'integration.disconnect', module: 'integration', description: 'Disconnect marketplace integrations' },
];

const EVENT_CATALOG = [
  { eventType: 'order.confirmed',  version: 1, module: 'order',   description: 'An order was confirmed by the system',       schemaJson: { type: 'object', properties: { orderId: { type: 'string' }, customerId: { type: 'string' }, totalAmount: { type: 'number' } } } },
  { eventType: 'order.shipped',    version: 1, module: 'order',   description: 'An order was marked as shipped',             schemaJson: { type: 'object', properties: { orderId: { type: 'string' }, trackingNumber: { type: 'string' } } } },
  { eventType: 'order.delivered',  version: 1, module: 'order',   description: 'An order was marked as delivered',           schemaJson: { type: 'object', properties: { orderId: { type: 'string' }, deliveredAt: { type: 'string' } } } },
  { eventType: 'order.cancelled',  version: 1, module: 'order',   description: 'An order was cancelled',                    schemaJson: { type: 'object', properties: { orderId: { type: 'string' }, reason: { type: 'string' } } } },
  { eventType: 'user.created',     version: 1, module: 'user',    description: 'A new user account was created',            schemaJson: { type: 'object', properties: { userId: { type: 'string' }, email: { type: 'string' } } } },
  { eventType: 'payment.received', version: 1, module: 'payment', description: 'A payment was successfully received',        schemaJson: { type: 'object', properties: { paymentId: { type: 'string' }, orderId: { type: 'string' }, amount: { type: 'number' } } } },
];

export async function seedWebhook() {
  console.log('🌱 Seeding webhook permissions and event catalog...');

  // Upsert permissions
  for (const perm of PERMISSIONS) {
    await prisma.permission.upsert({
      where: { code: perm.code },
      update: { module: perm.module, description: perm.description },
      create: { code: perm.code, module: perm.module, description: perm.description },
    });
  }

  // Upsert event catalog
  for (const entry of EVENT_CATALOG) {
    await prisma.webhookEventCatalog.upsert({
      where: { eventType: entry.eventType },
      update: { version: entry.version, module: entry.module, description: entry.description, schemaJson: entry.schemaJson },
      create: { eventType: entry.eventType, version: entry.version, module: entry.module, description: entry.description, schemaJson: entry.schemaJson },
    });
  }

  // Assign all 12 permissions to ADMIN and SUPER_ADMIN roles
  const adminRoles = await prisma.role.findMany({ where: { code: { in: ['ADMIN', 'SUPER_ADMIN'] } } });
  const allWebhookPerms = await prisma.permission.findMany({ where: { module: { in: ['webhook', 'integration'] } } });
  for (const role of adminRoles) {
    for (const perm of allWebhookPerms) {
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId: perm.id } },
        update: {},
        create: { roleId: role.id, permissionId: perm.id },
      });
    }
  }

  // Upsert cleanup scheduled job
  await prisma.scheduledJob.upsert({
    where: { name: 'webhook.cleanup-deliveries' },
    update: {
      cronExpression: '0 2 * * *', // 02:00 nightly
      enabled: true,
      description: 'Soft-delete webhook delivery attempts older than 30 days',
    },
    create: {
      name: 'webhook.cleanup-deliveries',
      displayName: 'Webhook Delivery Cleanup',
      cronExpression: '0 2 * * *',
      queueName: 'low',
      jobName: 'webhook.cleanup-deliveries',
      jobData: {},
      enabled: true,
      description: 'Soft-delete webhook delivery attempts older than 30 days',
    },
  });

  console.log(`✅ Seeded ${PERMISSIONS.length} permissions and ${EVENT_CATALOG.length} event catalog entries`);
}
