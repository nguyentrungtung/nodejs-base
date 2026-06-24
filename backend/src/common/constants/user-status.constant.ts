export const UserStatus = {
  ACTIVE: 'active',
  SUSPENDED: 'suspended',
  BANNED: 'banned',
} as const;

export type UserStatusType = (typeof UserStatus)[keyof typeof UserStatus];
