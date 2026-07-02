import { prisma } from '@common/db/prisma';

export const eventCatalogService = {
  async listEvents() {
    return prisma.webhookEventCatalog.findMany({
      where: { isActive: true },
      orderBy: { eventType: 'asc' },
    });
  },
};
