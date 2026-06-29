import { prisma } from '@common/db/prisma';
import {
  PaginationQuery,
  PaginatedResult,
  buildPaginatedResult,
  getSkip,
} from '@common/utils/pagination.util';
import type { ExportFilters } from '@common/export';
import { UserProfile, UserSummary } from './user.types';

export const EXPORT_MAX_ROWS = 50_000;
export const EXPORT_SYNC_THRESHOLD = 1_000;

function buildExportWhere(filters?: ExportFilters) {
  const where: Record<string, unknown> = { deletedAt: null };
  if (filters?.search) {
    where['OR'] = [
      { email: { contains: filters.search, mode: 'insensitive' } },
      { firstName: { contains: filters.search, mode: 'insensitive' } },
      { lastName: { contains: filters.search, mode: 'insensitive' } },
    ];
  }
  if (filters?.status) {
    where['status'] = filters.status;
  }
  return where;
}

export async function countUsersForExport(filters?: ExportFilters): Promise<number> {
  return prisma.user.count({ where: buildExportWhere(filters) });
}

export async function listAllUsersForExport(filters?: ExportFilters): Promise<UserSummary[]> {
  const users = await prisma.user.findMany({
    where: buildExportWhere(filters),
    orderBy: { createdAt: 'desc' },
    take: EXPORT_MAX_ROWS,
    include: {
      userRoles: { include: { role: { select: { id: true, name: true } } } },
    },
  });
  return users.map(toSummary);
}

function toProfile(user: {
  id: string;
  email: string;
  passwordHash?: string | null;
  firstName: string;
  lastName: string;
  username: string | null;
  displayName: string | null;
  status: string;
  emailVerified: boolean;
  locale: string;
  timezone: string;
  avatarFileId: string | null;
  avatarUrl?: string | null;
  phoneNumber: string | null;
  address: string | null;
  city: string | null;
  country: string | null;
  ranking: string | null;
  points: number;
  lastLoginAt: Date | null;
  createdAt: Date;
  userRoles?: Array<{ role: { id: string; name: string } }>;
  oauthProviders?: Array<{ provider: string }>;
}): UserProfile {
  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    username: user.username,
    displayName: user.displayName,
    status: user.status,
    emailVerified: user.emailVerified,
    locale: user.locale,
    timezone: user.timezone,
    avatarFileId: user.avatarFileId,
    avatarUrl: user.avatarUrl ?? null,
    hasPassword: user.passwordHash !== undefined ? user.passwordHash !== null : true,
    linkedProviders: (user.oauthProviders ?? []).map((p) => p.provider),
    phoneNumber: user.phoneNumber,
    address: user.address,
    city: user.city,
    country: user.country,
    ranking: user.ranking,
    points: user.points,
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt,
    roles: (user.userRoles ?? []).map((ur) => ({ id: ur.role.id, name: ur.role.name })),
  };
}

function toSummary(user: {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  username: string | null;
  displayName: string | null;
  status: string;
  emailVerified: boolean;
  ranking: string | null;
  points: number;
  lastLoginAt: Date | null;
  createdAt: Date;
  userRoles?: Array<{ role: { id: string; name: string } }>;
}): UserSummary {
  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    username: user.username,
    displayName: user.displayName,
    status: user.status,
    emailVerified: user.emailVerified,
    ranking: user.ranking,
    points: user.points,
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt,
    roles: (user.userRoles ?? []).map((ur) => ({ id: ur.role.id, name: ur.role.name })),
  };
}

export async function createUser(data: {
  email: string;
  passwordHash: string | null;
  firstName: string;
  lastName: string;
  avatarUrl?: string | null;
  username?: string | null;
  phoneNumber?: string | null;
  address?: string | null;
  city?: string | null;
  country?: string | null;
  ranking?: string | null;
  points?: number;
  status?: string;
  emailVerified?: boolean;
  locale?: string;
  timezone?: string;
  avatarFileId?: string | null;
  createdBy?: string;
}): Promise<UserProfile> {
  const user = await prisma.user.create({
    data: {
      email: data.email,
      passwordHash: data.passwordHash,
      firstName: data.firstName,
      lastName: data.lastName,
      ...(data.avatarUrl !== undefined && { avatarUrl: data.avatarUrl }),
      ...(data.username !== undefined && { username: data.username }),
      ...(data.phoneNumber !== undefined && { phoneNumber: data.phoneNumber }),
      ...(data.address !== undefined && { address: data.address }),
      ...(data.city !== undefined && { city: data.city }),
      ...(data.country !== undefined && { country: data.country }),
      ...(data.ranking !== undefined && { ranking: data.ranking }),
      ...(data.points !== undefined && { points: data.points }),
      ...(data.status !== undefined && { status: data.status }),
      ...(data.emailVerified !== undefined && { emailVerified: data.emailVerified }),
      ...(data.locale !== undefined && { locale: data.locale }),
      ...(data.timezone !== undefined && { timezone: data.timezone }),
      ...(data.avatarFileId !== undefined && { avatarFileId: data.avatarFileId }),
      createdBy: data.createdBy,
    },
  });

  return toProfile({ ...user, passwordHash: data.passwordHash });
}

export async function findById(id: string): Promise<UserProfile | null> {
  const user = await prisma.user.findFirst({
    where: { id, deletedAt: null },
    include: {
      userRoles: { include: { role: { select: { id: true, name: true } } } },
      oauthProviders: { select: { provider: true } },
    },
  });

  if (!user) return null;

  return toProfile(user);
}

export async function findByEmail(
  email: string
): Promise<{
  id: string;
  email: string;
  passwordHash: string | null;
  firstName: string;
  lastName: string;
  displayName: string | null;
  status: string;
  emailVerified: boolean;
  locale: string;
  timezone: string;
  avatarFileId: string | null;
  createdAt: Date;
  deletedAt: Date | null;
} | null> {
  const user = await prisma.user.findFirst({
    where: { email, deletedAt: null },
    select: {
      id: true,
      email: true,
      passwordHash: true,
      firstName: true,
      lastName: true,
      displayName: true,
      status: true,
      emailVerified: true,
      locale: true,
      timezone: true,
      avatarFileId: true,
      createdAt: true,
      deletedAt: true,
    },
  });

  return user;
}

export async function updateUser(
  id: string,
  data: Partial<{
    firstName: string;
    lastName: string;
    username: string | null;
    displayName: string | null;
    phoneNumber: string | null;
    address: string | null;
    city: string | null;
    country: string | null;
    ranking: string | null;
    points: number;
    locale: string;
    timezone: string;
    avatarFileId: string | null;
    passwordHash: string | null;
    status: string;
    emailVerified: boolean;
    lastLoginAt: Date | null;
    updatedBy: string;
  }>
): Promise<UserProfile> {
  const user = await prisma.user.update({
    where: { id },
    data,
  });

  return toProfile(user);
}

export async function listUsers(
  query: PaginationQuery & { search?: string }
): Promise<PaginatedResult<UserSummary>> {
  const skip = getSkip(query);
  const take = query.size;

  const baseWhere = { deletedAt: null };
  const searchWhere = query.search
    ? {
        OR: [
          { email: { contains: query.search, mode: 'insensitive' as const } },
          { firstName: { contains: query.search, mode: 'insensitive' as const } },
          { lastName: { contains: query.search, mode: 'insensitive' as const } },
          { username: { contains: query.search, mode: 'insensitive' as const } },
        ],
      }
    : {};
  const where = { ...baseWhere, ...searchWhere };

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      skip,
      take,
      orderBy: query.sort ? { [query.sort]: query.order ?? 'desc' } : { createdAt: 'desc' },
      include: {
        userRoles: { include: { role: { select: { id: true, name: true } } } },
      },
    }),
    prisma.user.count({ where }),
  ]);

  return buildPaginatedResult(users.map(toSummary), total, query);
}

export async function updateStatus(
  id: string,
  status: string,
  updatedBy?: string
): Promise<void> {
  await prisma.user.update({
    where: { id },
    data: { status, updatedBy },
  });
}
