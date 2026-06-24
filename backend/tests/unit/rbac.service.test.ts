// Mock dependencies before any imports
const mockListRoles = jest.fn();
const mockCreateRole = jest.fn();
const mockUpdateRole = jest.fn();
const mockSoftDeleteRole = jest.fn();
const mockFindRoleById = jest.fn();
const mockListPermissions = jest.fn();
const mockAssignPermissionsToRole = jest.fn();
const mockRevokePermissionsFromRole = jest.fn();
const mockAssignRolesToUser = jest.fn();
const mockRevokeRoleFromUser = jest.fn();

jest.mock('../../src/modules/rbac/rbac.repository', () => ({
  listRoles: mockListRoles,
  createRole: mockCreateRole,
  updateRole: mockUpdateRole,
  softDeleteRole: mockSoftDeleteRole,
  findRoleById: mockFindRoleById,
  listPermissions: mockListPermissions,
  assignPermissionsToRole: mockAssignPermissionsToRole,
  revokePermissionsFromRole: mockRevokePermissionsFromRole,
  assignRolesToUser: mockAssignRolesToUser,
  revokeRoleFromUser: mockRevokeRoleFromUser,
  getUserPermissions: jest.fn(),
}));

const mockEventBusEmit = jest.fn();
jest.mock('@common/events/mitt-event-bus', () => ({
  eventBus: { emit: mockEventBusEmit, on: jest.fn() },
}));

import * as rbacService from '../../src/modules/rbac/rbac.service';
import { NotFoundException } from '../../src/common/exception';

const mockRole = {
  id: 'role-uuid-1',
  code: 'ADMIN',
  name: 'Administrator',
  description: 'Full access',
  isSystem: false,
  createdAt: new Date('2024-01-01'),
};

describe('RBACService', () => {
  beforeEach(() => jest.clearAllMocks());

  describe('createRole', () => {
    it('returns role and emits role.created event', async () => {
      mockCreateRole.mockResolvedValue(mockRole);

      const result = await rbacService.createRole(
        { code: 'ADMIN', name: 'Administrator' },
        'user-id-1'
      );

      expect(mockCreateRole).toHaveBeenCalledWith({
        code: 'ADMIN',
        name: 'Administrator',
        createdBy: 'user-id-1',
      });
      expect(result).toEqual(mockRole);
      expect(mockEventBusEmit).toHaveBeenCalledWith('role.created', {
        roleId: mockRole.id,
        code: mockRole.code,
        name: mockRole.name,
        createdBy: 'user-id-1',
      });
    });
  });

  describe('deleteRole', () => {
    it('throws NotFoundException for unknown role', async () => {
      mockFindRoleById.mockResolvedValue(null);

      await expect(rbacService.deleteRole('unknown-id')).rejects.toThrow(NotFoundException);
      expect(mockSoftDeleteRole).not.toHaveBeenCalled();
    });

    it('calls softDeleteRole when role exists', async () => {
      mockFindRoleById.mockResolvedValue(mockRole);
      mockSoftDeleteRole.mockResolvedValue(undefined);

      await rbacService.deleteRole(mockRole.id);

      expect(mockSoftDeleteRole).toHaveBeenCalledWith(mockRole.id);
    });
  });

  describe('updateRole', () => {
    it('throws NotFoundException when role does not exist', async () => {
      mockFindRoleById.mockResolvedValue(null);

      await expect(
        rbacService.updateRole('non-existent', { name: 'New Name' }, 'user-id-1')
      ).rejects.toThrow(NotFoundException);
    });

    it('calls updateRole when role exists', async () => {
      mockFindRoleById.mockResolvedValue(mockRole);
      mockUpdateRole.mockResolvedValue({ ...mockRole, name: 'New Name' });

      const result = await rbacService.updateRole(mockRole.id, { name: 'New Name' }, 'user-id-1');

      expect(mockUpdateRole).toHaveBeenCalledWith(mockRole.id, {
        name: 'New Name',
        updatedBy: 'user-id-1',
      });
      expect(result.name).toBe('New Name');
    });
  });

  describe('listPermissions', () => {
    it('returns grouped permissions by module', async () => {
      const grouped = {
        role: [{ id: 'p1', code: 'role.view', description: 'View roles' }],
        user: [{ id: 'p2', code: 'user.view', description: 'View users' }],
      };
      mockListPermissions.mockResolvedValue(grouped);

      const result = await rbacService.listPermissions();

      expect(result).toEqual(grouped);
      expect(mockListPermissions).toHaveBeenCalledTimes(1);
    });
  });

  describe('assignRolesToUser', () => {
    it('calls assignRolesToUser and emits role.assigned event per role', async () => {
      mockAssignRolesToUser.mockResolvedValue(undefined);

      await rbacService.assignRolesToUser(
        'user-uuid-1',
        { roleIds: ['role-uuid-1', 'role-uuid-2'] },
        'admin-uuid'
      );

      expect(mockAssignRolesToUser).toHaveBeenCalledWith('user-uuid-1', [
        'role-uuid-1',
        'role-uuid-2',
      ]);
      expect(mockEventBusEmit).toHaveBeenCalledTimes(2);
      expect(mockEventBusEmit).toHaveBeenCalledWith('role.assigned', {
        userId: 'user-uuid-1',
        roleId: 'role-uuid-1',
        assignedBy: 'admin-uuid',
      });
      expect(mockEventBusEmit).toHaveBeenCalledWith('role.assigned', {
        userId: 'user-uuid-1',
        roleId: 'role-uuid-2',
        assignedBy: 'admin-uuid',
      });
    });
  });

  describe('assignPermissionsToRole', () => {
    it('throws NotFoundException when role does not exist', async () => {
      mockFindRoleById.mockResolvedValue(null);

      await expect(
        rbacService.assignPermissionsToRole('non-existent', { permissionIds: ['p1'] })
      ).rejects.toThrow(NotFoundException);
    });

    it('assigns permissions when role exists', async () => {
      mockFindRoleById.mockResolvedValue(mockRole);
      mockAssignPermissionsToRole.mockResolvedValue(undefined);

      await rbacService.assignPermissionsToRole(mockRole.id, { permissionIds: ['p1', 'p2'] });

      expect(mockAssignPermissionsToRole).toHaveBeenCalledWith(mockRole.id, ['p1', 'p2']);
    });
  });

  describe('revokePermissionsFromRole', () => {
    it('throws NotFoundException when role does not exist', async () => {
      mockFindRoleById.mockResolvedValue(null);

      await expect(
        rbacService.revokePermissionsFromRole('non-existent', 'perm-id-1')
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('revokeRoleFromUser', () => {
    it('calls revokeRoleFromUser repository method', async () => {
      mockRevokeRoleFromUser.mockResolvedValue(undefined);

      await rbacService.revokeRoleFromUser('user-uuid-1', 'role-uuid-1');

      expect(mockRevokeRoleFromUser).toHaveBeenCalledWith('user-uuid-1', 'role-uuid-1');
    });
  });
});
