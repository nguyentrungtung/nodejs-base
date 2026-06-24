import { prisma } from '@common/db/prisma';
import { redis } from '@common/cache/redis';
import { REDIS_SETTING_KEY_PREFIX, SETTING_CACHE_TTL } from '@common/constants/security.constant';
import { SettingSummary } from './settings.types';

function mapSetting(s: {
  id: string;
  key: string;
  value: unknown;
  type: string;
  group: string;
  isPublic: boolean;
  description: string | null;
  updatedAt: Date;
}): SettingSummary {
  return {
    id: s.id,
    key: s.key,
    value: s.value,
    type: s.type,
    group: s.group,
    isPublic: s.isPublic,
    description: s.description,
    updatedAt: s.updatedAt,
  };
}

const CACHE_KEY = (key: string) => `${REDIS_SETTING_KEY_PREFIX}${key}`;

export async function findByKey(key: string): Promise<SettingSummary | null> {
  // 1. Check Redis cache
  const cached = await redis.get(CACHE_KEY(key));
  if (cached) return JSON.parse(cached) as SettingSummary;

  // 2. Miss → query DB
  const setting = await prisma.setting.findUnique({ where: { key } });
  if (!setting) return null;

  const mapped = mapSetting(setting);

  // 3. Store in cache with TTL
  await redis.set(CACHE_KEY(key), JSON.stringify(mapped), 'EX', SETTING_CACHE_TTL);

  return mapped;
}

export async function findByGroup(group: string): Promise<SettingSummary[]> {
  const settings = await prisma.setting.findMany({
    where: { group },
    orderBy: { key: 'asc' },
  });
  return settings.map(mapSetting);
}

export async function findPublic(): Promise<SettingSummary[]> {
  const settings = await prisma.setting.findMany({
    where: { isPublic: true },
    orderBy: { key: 'asc' },
  });
  return settings.map(mapSetting);
}

export async function findAll(): Promise<SettingSummary[]> {
  const settings = await prisma.setting.findMany({ orderBy: { key: 'asc' } });
  return settings.map(mapSetting);
}

export async function upsert(key: string, value: unknown, updatedBy?: string): Promise<SettingSummary> {
  const type = typeof value === 'boolean' ? 'boolean' : typeof value === 'number' ? 'number' : 'string';
  const setting = await prisma.setting.upsert({
    where: { key },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    update: { value: value as any, updatedBy },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    create: { key, value: value as any, type, group: 'general', isPublic: false, updatedBy },
  });

  // Invalidate cache
  await redis.del(CACHE_KEY(key));

  return mapSetting(setting);
}
