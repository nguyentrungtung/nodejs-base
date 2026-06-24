export interface Permission {
  id: string;
  code: string;
  module: string;
  action: string;
  description: string;
}

export interface PermissionGroup {
  module: string;
  permissions: Permission[];
}

export interface RoleSummary {
  id: string;
  code: string;
  name: string;
  isSystem: boolean;
  permissionCount?: number;
}

export interface Role extends RoleSummary {
  description?: string | null;
  permissions: Permission[];
  userCount: number;
  createdAt: string;
}

export interface CreateRoleDto {
  code: string;
  name: string;
  description?: string;
  permissionIds: string[];
}

export interface UpdateRoleDto {
  name?: string;
  description?: string;
}

export interface AssignPermissionsDto {
  permissionIds: string[];
}
