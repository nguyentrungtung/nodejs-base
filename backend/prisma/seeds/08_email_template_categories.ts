import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const categories = [
  { name: 'Email Hệ Thống', slug: 'system', description: 'System emails: password reset, account verification' },
  { name: 'Email Marketing', slug: 'marketing', description: 'Marketing campaigns, promotions, newsletters' },
  { name: 'Email Thông Báo', slug: 'notification', description: 'Event alerts, reminders, announcements' },
  { name: 'Email Giao Dịch', slug: 'transactional', description: 'Order confirmations, invoices, salary notifications' },
];

const permissions = [
  { code: 'email-template.create', module: 'email-template', description: 'Create email templates' },
  { code: 'email-template.read',   module: 'email-template', description: 'View email templates and preview' },
  { code: 'email-template.update', module: 'email-template', description: 'Edit email templates' },
  { code: 'email-template.delete', module: 'email-template', description: 'Delete email templates' },
  { code: 'email-template.manage', module: 'email-template', description: 'Manage email template categories' },
];

export async function seed08EmailTemplateCategories() {
  // Upsert 4 system categories
  for (const cat of categories) {
    await prisma.emailTemplateCategory.upsert({
      where: { slug: cat.slug },
      update: { name: cat.name, description: cat.description },
      create: { ...cat, isSystem: true },
    });
  }

  // Upsert 5 permissions
  for (const perm of permissions) {
    await prisma.permission.upsert({
      where: { code: perm.code },
      update: {},
      create: perm,
    });
  }

  // Assign all 5 permissions to SUPER_ADMIN role
  const superAdminRole = await prisma.role.findUnique({ where: { code: 'SUPER_ADMIN' } });
  if (superAdminRole) {
    for (const perm of permissions) {
      const permission = await prisma.permission.findUnique({ where: { code: perm.code } });
      if (permission) {
        await prisma.rolePermission.upsert({
          where: { roleId_permissionId: { roleId: superAdminRole.id, permissionId: permission.id } },
          update: {},
          create: { roleId: superAdminRole.id, permissionId: permission.id },
        });
      }
    }
  }

  console.log(`✔ 08_email_template_categories — ${categories.length} categories and ${permissions.length} permissions seeded`);
}
