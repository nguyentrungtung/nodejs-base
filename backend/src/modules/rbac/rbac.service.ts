import * as rbacRepo from './rbac.repository';
import { eventBus } from '@common/events/mitt-event-bus';
import { NotFoundException } from '@common/exception';
import { CreateRoleDto, UpdateRoleDto, AssignPermissionsDto, AssignRolesDto } from './rbac.schema';
import { PaginationQuery } from '@common/utils/pagination.util';

export async function createRole(dto: CreateRoleDto, createdBy?: string) {
  const role = await rbacRepo.createRole({ ...dto, createdBy });
  eventBus.emit('role.created', {
    roleId: role.id,
    code: role.code,
    name: role.name,
    createdBy: createdBy ?? '',
  });
  try {
    await require('../audit/index').auditLog('role.created', { actorId: createdBy, entityType: 'Role', entityId: role.id });
  } catch {}
  return role;
}

export async function updateRole(id: string, dto: UpdateRoleDto, updatedBy?: string) {
  const existing = await rbacRepo.findRoleById(id);
  if (!existing) throw new NotFoundException('Role not found');
  const result = await rbacRepo.updateRole(id, { ...dto, updatedBy });
  try {
    await require('../audit/index').auditLog('role.updated', { actorId: updatedBy, entityType: 'Role', entityId: id });
  } catch {}
  return result;
}

export async function deleteRole(id: string) {
  const existing = await rbacRepo.findRoleById(id);
  if (!existing) throw new NotFoundException('Role not found');
  await rbacRepo.softDeleteRole(id);
  try {
    await require('../audit/index').auditLog('role.deleted', { entityType: 'Role', entityId: id });
  } catch {}
}

export async function listRoles(query: PaginationQuery & { search?: string }) {
  return rbacRepo.listRoles(query);
}

export async function getRoleById(id: string) {
  const role = await rbacRepo.getRoleById(id);
  if (!role) throw new NotFoundException('Role not found');
  return role;
}

export async function listPermissions() {
  return rbacRepo.listPermissions();
}

export async function assignPermissionsToRole(roleId: string, dto: AssignPermissionsDto) {
  const role = await rbacRepo.findRoleById(roleId);
  if (!role) throw new NotFoundException('Role not found');
  await rbacRepo.assignPermissionsToRole(roleId, dto.permissionIds);
  try {
    await require('../audit/index').auditLog('permission.assigned', { entityType: 'Role', entityId: roleId });
  } catch {}
}

export async function revokePermissionsFromRole(roleId: string, permissionId: string) {
  const role = await rbacRepo.findRoleById(roleId);
  if (!role) throw new NotFoundException('Role not found');
  await rbacRepo.revokePermissionsFromRole(roleId, [permissionId]);
  try {
    await require('../audit/index').auditLog('permission.revoked', { entityType: 'Role', entityId: roleId });
  } catch {}
}

export async function assignRolesToUser(userId: string, dto: AssignRolesDto, assignedBy?: string) {
  await rbacRepo.assignRolesToUser(userId, dto.roleIds);
  // Emit one event per assigned role to match the typed DomainEvents shape
  for (const roleId of dto.roleIds) {
    eventBus.emit('role.assigned', {
      userId,
      roleId,
      assignedBy: assignedBy ?? '',
    });
  }
  try {
    await require('../audit/index').auditLog('role.assigned_to_user', { actorId: assignedBy, entityType: 'User', entityId: userId });
  } catch {}
}

export async function revokeRoleFromUser(userId: string, roleId: string) {
  await rbacRepo.revokeRoleFromUser(userId, roleId);
}
