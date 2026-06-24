import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function main() {
  const users = await prisma.user.findMany({
    include: { userRoles: { orderBy: { assignedAt: 'asc' } } }
  });

  let count = 0;
  for (const user of users) {
    if (user.userRoles.length > 1) {
      console.log(`User ${user.email} has ${user.userRoles.length} roles. Keeping the first one.`);
      const [keep, ...remove] = user.userRoles;
      for (const roleToRemove of remove) {
        await prisma.userRole.delete({
          where: {
            userId_roleId: {
              userId: user.id,
              roleId: roleToRemove.roleId
            }
          }
        });
        count++;
      }
    }
  }
  console.log(`Done cleaning up. Removed ${count} duplicate roles.`);
}
main().catch(console.error).finally(() => prisma.$disconnect());
