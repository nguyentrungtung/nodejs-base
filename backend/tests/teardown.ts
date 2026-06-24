afterAll(async () => {
  try {
    const { prisma } = await import('../src/common/db/prisma');
    await prisma.$disconnect();
  } catch {
    // Prisma may not have been initialised (mocked test suites)
  }

  try {
    const { redis } = await import('../src/common/cache/redis');
    await redis.quit();
  } catch {
    // Redis may not have been initialised (mocked test suites)
  }
});
