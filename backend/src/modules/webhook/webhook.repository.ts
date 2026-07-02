import { prisma } from '@common/db/prisma';
import { WebhookEndpointDto } from './webhook.types';

export async function findById(id: string): Promise<WebhookEndpointDto | null> {
  // TODO: implement
  return null;
}
