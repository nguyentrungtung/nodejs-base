export type RoleSummary = {
  id: string;
  code: string;
  name: string;
  description?: string | null;
  isSystem: boolean;
  createdAt: Date;
  permissionCount?: number;
};

export type PermissionCode = string;

export type PermissionsByModule = Record<
  string,
  Array<{ id: string; code: string; description?: string | null }>
>;
