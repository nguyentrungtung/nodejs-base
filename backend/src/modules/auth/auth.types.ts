export interface AuthUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  displayName: string | null;
  status: string;
  emailVerified: boolean;
  locale: string;
  timezone: string;
  avatarFileId: string | null;
  createdAt: Date;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  expiresIn: number; // access token TTL in seconds
  user: AuthUser;
  permissions: string[];
}

export interface AuthSession {
  id: string;
  deviceInfo: string | null;
  ipAddress: string | null;
  createdAt: Date;
  expiresAt: Date;
}

export interface RegisterResult {
  userId: string;
  email: string;
  message: string;
}

export type OAuthProviderName = 'google' | 'facebook';

export interface OAuthProfile {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  avatarUrl?: string;
}
