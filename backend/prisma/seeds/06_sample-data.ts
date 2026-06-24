import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

export async function seed06SampleData() {
  if (process.env.APP_ENV === 'production') {
    console.log('Skipping sample data in production');
    return;
  }

  const demoPasswordHash = await bcrypt.hash('Demo@123', 12);

  // Create 2 ADMIN demo users
  const adminUsers = [];
  for (let i = 1; i <= 2; i++) {
    const email = `demo-admin-${i}@example.com`;
    const user = await prisma.user.upsert({
      where: { email },
      update: {},
      create: {
        email,
        passwordHash: demoPasswordHash,
        firstName: `Demo Admin`,
        lastName: `${i}`,
        emailVerified: true,
        status: 'active',
      },
    });
    adminUsers.push(user);
  }

  // Create 8 USER demo users
  const regularUsers = [];
  for (let i = 1; i <= 8; i++) {
    const email = `demo-user-${i}@example.com`;
    const user = await prisma.user.upsert({
      where: { email },
      update: {},
      create: {
        email,
        passwordHash: demoPasswordHash,
        firstName: `Demo User`,
        lastName: `${i}`,
        emailVerified: true,
        status: 'active',
      },
    });
    regularUsers.push(user);
  }

  // Assign ADMIN role to demo admin users
  const adminRole = await prisma.role.findUnique({ where: { code: 'ADMIN' } });
  if (adminRole) {
    for (const user of adminUsers) {
      await prisma.userRole.upsert({
        where: { userId_roleId: { userId: user.id, roleId: adminRole.id } },
        update: {},
        create: { userId: user.id, roleId: adminRole.id },
      });
    }
  }

  // Assign USER role to demo regular users
  const userRole = await prisma.role.findUnique({ where: { code: 'USER' } });
  if (userRole) {
    for (const user of regularUsers) {
      await prisma.userRole.upsert({
        where: { userId_roleId: { userId: user.id, roleId: userRole.id } },
        update: {},
        create: { userId: user.id, roleId: userRole.id },
      });
    }
  }

  // Create 3 sample notifications per demo user (all 10 demo users)
  const allDemoUsers = [...adminUsers, ...regularUsers];
  const existingNotifCount = await prisma.notification.count({
    where: { userId: { in: allDemoUsers.map((u) => u.id) } },
  });

  if (existingNotifCount === 0) {
    const notificationData = allDemoUsers.flatMap((user) =>
      [1, 2, 3].map((n) => ({
        userId: user.id,
        type: 'system',
        title: 'Welcome',
        body: `Welcome to MyApp! This is notification ${n}.`,
        channel: 'inapp',
      })),
    );
    await prisma.notification.createMany({
      data: notificationData,
      skipDuplicates: true,
    });
  }

  // Create 10 sample audit log entries
  const firstDemoUser = regularUsers[0];
  if (firstDemoUser) {
    const existingAuditCount = await prisma.auditLog.count({
      where: { actorId: firstDemoUser.id, action: 'auth.login_success' },
    });

    if (existingAuditCount === 0) {
      await prisma.auditLog.createMany({
        data: Array.from({ length: 10 }, (_, i) => ({
          actorId: firstDemoUser.id,
          actorEmail: firstDemoUser.email,
          action: 'auth.login_success',
          entityType: 'User',
          entityId: firstDemoUser.id,
          ipAddress: '127.0.0.1',
          userAgent: 'Mozilla/5.0 (seed)',
        })),
        skipDuplicates: false,
      });
    }

    // Create 3 sample file records
    const existingFileCount = await prisma.file.count({
      where: { uploadedBy: firstDemoUser.id, provider: 'local' },
    });

    if (existingFileCount === 0) {
      await prisma.file.createMany({
        data: [1, 2, 3].map((n) => ({
          originalName: `image-${n}.jpg`,
          storagePath: `uploads/sample/image-${n}.jpg`,
          mimeType: 'image/jpeg',
          sizeBytes: 102400,
          provider: 'local',
          uploadedBy: firstDemoUser.id,
        })),
        skipDuplicates: true,
      });
    }
  }

  console.log(
    `✔ 06_sample-data — ${adminUsers.length} admin users, ${regularUsers.length} regular users, notifications, audit logs, and files seeded`,
  );
}
