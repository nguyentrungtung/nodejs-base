import { prisma } from '@common/db/prisma';
import { UwebhookSummary } from './webhook.types';

export async function findById(id: string): Promise<UwebhookSummary | null> {
  // TODO: implement
  return null;
}
