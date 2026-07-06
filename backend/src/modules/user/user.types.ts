export type UserContactInfo = {
  email: string;
  phone: string | null;
};

export type UserSummary = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  username: string | null;
  displayName: string | null;
  status: string;
  emailVerified: boolean;
  createdAt: Date;
  lastLoginAt: Date | null;
  roles: Array<{ id: string; name: string }>;
  ranking: string | null;
  points: number;
};

export type UserProfile = UserSummary & {
  locale: string;
  timezone: string;
  avatarFileId: string | null;
  avatarUrl: string | null;
  hasPassword: boolean;
  linkedProviders: string[];
  phoneNumber: string | null;
  address: string | null;
  city: string | null;
  country: string | null;
};
