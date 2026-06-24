export type UserStatus = 'active' | 'suspended' | 'banned';

export interface RoleSummary {
  id: string;
  code: string;
  name: string;
  isSystem: boolean;
}

export interface UserProfile {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  displayName: string;
  username?: string;
  avatarUrl?: string;
  locale: string;
  timezone: string;
  status: UserStatus;
  emailVerified: boolean;
  roles: RoleSummary[];
  createdAt: string;
  updatedAt: string;
}

export interface UserSummary {
  id: string;
  email: string;
  displayName: string;
  avatarUrl?: string;
  status: UserStatus;
  roles: RoleSummary[];
  createdAt: string;
}

export interface CreateUserDto {
  firstName: string;
  lastName: string;
  email: string;
  username?: string;
  temporaryPassword: string;
  roleId: string;
  status: UserStatus;
}

export interface UpdateUserDto {
  firstName?: string;
  lastName?: string;
  username?: string;
  roleId?: string;
  status?: UserStatus;
}

export interface PaginatedUsers {
  items: UserSummary[];
  meta: { page: number; size: number; total: number; totalPages: number };
}
