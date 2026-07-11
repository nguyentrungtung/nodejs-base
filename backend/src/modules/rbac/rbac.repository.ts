import { prisma } from '@common/db/prisma';
import { Prisma } from '@prisma/client';
import { PaginationQuery, PaginatedResult, buildPaginatedResult, getSkip } from '@common/utils/pagination.util';
import { RoleSummary, PermissionsByModule } from './rbac.types';
import { ConflictException, ForbiddenException, NotFoundException } from '@common/exception';

export async function getUserPermissions(userId: string): Promise<string[]> {
  const rows = await prisma.$queryRaw<Array<{ code: string }>>(
    Prisma.sql`
      SELECT p.code
      FROM tbl_user_roles ur
      JOIN tbl_roles r ON r.id = ur.role_id AND r.deleted_at IS NULL
      JOIN tbl_role_permissions rp ON rp.role_id = r.id
      JOIN tbl_permissions p ON p.id = rp.permission_id
      WHERE ur.user_id = ${userId}
    `
  );

  return rows.map((row) => row.code);
}

export async function listRoles(
  query: PaginationQuery & { search?: string }
): Promise<PaginatedResult<RoleSummary>> {
  const where: Prisma.RoleWhereInput = {
    deletedAt: null,
    ...(query.search
      ? {
          OR: [
            { name: { contains: query.search, mode: 'insensitive' } },
            { code: { contains: query.search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const [total, roles] = await Promise.all([
    prisma.role.count({ where }),
    prisma.role.findMany({
      where,
      skip: getSkip(query),
      take: query.size,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        code: true,
        name: true,
        description: true,
        isSystem: true,
        createdAt: true,
        _count: { select: { rolePermissions: true } },
      },
    }),
  ]);

  const mapped: RoleSummary[] = roles.map((r) => ({
    id: r.id,
    code: r.code,
    name: r.name,
    description: r.description,
    isSystem: r.isSystem,
    createdAt: r.createdAt,
    permissionCount: r._count.rolePermissions,
  }));

  return buildPaginatedResult<RoleSummary>(mapped, total, query);
}

export async function createRole(dto: {
  code: string;
  name: string;
  description?: string;
  createdBy?: string;
}): Promise<RoleSummary> {
  try {
    const role = await prisma.role.create({
      data: {
        code: dto.code,
        name: dto.name,
        description: dto.description,
        createdBy: dto.createdBy,
      },
      select: { id: true, code: true, name: true, description: true, isSystem: true, createdAt: true },
    });
    return role;
  } catch (e: any) {
    if (e.code === 'P2002') throw new ConflictException('Role with this code already exists');
    throw e;
  }
}

export async function updateRole(
  id: string,
  dto: { name?: string; description?: string; updatedBy?: string }
): Promise<RoleSummary> {
  const existing = await prisma.role.findFirst({ where: { id, deletedAt: null } });
  if (!existing) throw new NotFoundException('Role not found');

  const role = await prisma.role.update({
    where: { id },
    data: {
      name: dto.name,
      description: dto.description,
      updatedBy: dto.updatedBy,
    },
    select: { id: true, code: true, name: true, description: true, isSystem: true, createdAt: true },
  });
  return role;
}

export async function softDeleteRole(id: string): Promise<void> {
  const existing = await prisma.role.findFirst({ where: { id, deletedAt: null } });
  if (!existing) throw new NotFoundException('Role not found');
  if (existing.isSystem) throw new ForbiddenException('System roles cannot be deleted');

  // P34 delete pipeline: clean junction tables before soft-deleting the role
  await prisma.rolePermission.deleteMany({ where: { roleId: id } });
  await prisma.userRole.deleteMany({ where: { roleId: id } });
  await prisma.role.update({
    where: { id },
    data: { deletedAt: new Date() },
  });
}

export async function getRoleById(id: string): Promise<(RoleSummary & { permissions: Array<{ id: string; code: string; description?: string | null }> }) | null> {
  const role = await prisma.role.findFirst({
    where: { id, deletedAt: null },
    select: {
      id: true,
      code: true,
      name: true,
      description: true,
      isSystem: true,
      createdAt: true,
      rolePermissions: {
        select: { permission: { select: { id: true, code: true, description: true } } },
      },
    },
  });
  if (!role) return null;
  return {
    id: role.id,
    code: role.code,
    name: role.name,
    description: role.description,
    isSystem: role.isSystem,
    createdAt: role.createdAt,
    permissions: role.rolePermissions.map((rp) => rp.permission),
  };
}

export async function assignPermissionsToRole(roleId: string, permissionIds: string[]): Promise<void> {
  await prisma.rolePermission.deleteMany({ where: { roleId } });
  await prisma.rolePermission.createMany({
    data: permissionIds.map((permissionId) => ({ roleId, permissionId })),
  });
}

export async function revokePermissionsFromRole(roleId: string, permissionIds: string[]): Promise<void> {
  await prisma.rolePermission.deleteMany({
    where: { roleId, permissionId: { in: permissionIds } },
  });
}

export async function listPermissions(): Promise<PermissionsByModule> {
  const permissions = await prisma.permission.findMany({
    select: { id: true, code: true, description: true, module: true },
    orderBy: [{ module: 'asc' }, { code: 'asc' }],
  });

  const grouped: PermissionsByModule = {};
  for (const perm of permissions) {
    const mod = perm.module ?? 'uncategorized';
    if (!grouped[mod]) grouped[mod] = [];
    grouped[mod].push({ id: perm.id, code: perm.code, description: perm.description });
  }
  return grouped;
}

export async function assignRolesToUser(userId: string, roleIds: string[]): Promise<void> {
  await prisma.userRole.createMany({
    data: roleIds.map((roleId) => ({ userId, roleId })),
    skipDuplicates: true,
  });
}

export async function revokeRoleFromUser(userId: string, roleId: string): Promise<void> {
  await prisma.userRole.deleteMany({ where: { userId, roleId } });
}

export async function findRoleById(id: string): Promise<RoleSummary | null> {
  return prisma.role.findFirst({
    where: { id, deletedAt: null },
    select: { id: true, code: true, name: true, description: true, isSystem: true, createdAt: true },
  });
}
