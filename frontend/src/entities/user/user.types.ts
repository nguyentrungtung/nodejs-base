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
  phoneNumber?: string;
  address?: string;
  city?: string;
  country?: string;
  ranking?: string;
  points?: number;
  avatarUrl?: string;
  locale: string;
  timezone: string;
  status: UserStatus;
  emailVerified: boolean;
  roles: RoleSummary[];
  lastLoginAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface UserSummary {
  id: string;
  email: string;
  displayName: string;
  firstName: string;
  lastName: string;
  username?: string;
  avatarUrl?: string;
  status: UserStatus;
  roles: RoleSummary[];
  ranking?: string;
  points?: number;
  twoFactorEnabled?: boolean;
  storageUsedBytes?: number;
  lastLoginAt?: string;
  createdAt: string;
}

export interface CreateUserDto {
  firstName: string;
  lastName: string;
  email: string;
  username?: string;
  phoneNumber?: string;
  address?: string;
  city?: string;
  country?: string;
  ranking?: string;
  points?: number;
  temporaryPassword: string;
  roleId: string;
  status: UserStatus;
}

export interface UpdateUserDto {
  firstName?: string;
  lastName?: string;
  username?: string;
  phoneNumber?: string;
  address?: string;
  city?: string;
  country?: string;
  ranking?: string;
  points?: number;
  roleId?: string;
  status?: UserStatus;
}

export interface PaginatedUsers {
  items: UserSummary[];
  meta: { page: number; size: number; total: number; totalPages: number };
}
