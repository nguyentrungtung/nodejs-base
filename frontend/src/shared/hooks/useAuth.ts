import { create } from 'zustand';
import { setAccessToken, clearAuth, apiClient } from '@shared/api/client';

export type UserProfile = {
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
  createdAt: string;
};

export type LoginResult =
  | { type: 'success' }
  | { type: 'mfa'; challengeToken: string }
  | { type: 'setup_required'; setupToken: string; message: string };

let hydratePromise: Promise<void> | null = null;

interface AuthState {
  user: UserProfile | null;
  permissions: string[];
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<LoginResult>;
  logout: () => Promise<void>;
  setUser: (user: UserProfile) => void;
  setToken: (token: string, permissions: string[]) => void;
  hydrate: () => Promise<void>;
}

export const useAuth = create<AuthState>((set, get) => ({
  user: null,
  permissions: [],
  isAuthenticated: false,
  isLoading: true,

  login: async (email: string, password: string): Promise<LoginResult> => {
    const { data } = await apiClient.post('/api/v1/auth/login', { email, password });
    const payload = data.data;
    if (payload?.mfaRequired) {
      return { type: 'mfa', challengeToken: payload.challengeToken };
    }
    if (payload?.requires2faSetup) {
      return { type: 'setup_required', setupToken: payload.setupToken, message: payload.message };
    }
    const { accessToken, user, permissions } = payload;
    setAccessToken(accessToken);
    set({ user: user ?? null, permissions: permissions ?? [], isAuthenticated: true });
    return { type: 'success' };
  },

  logout: async () => {
    try {
      await apiClient.post('/api/v1/auth/logout');
    } finally {
      clearAuth();
      set({ user: null, permissions: [], isAuthenticated: false });
    }
  },

  setUser: (user) => set({ user }),

  setToken: (token, permissions) => {
    setAccessToken(token);
    set({ permissions, isAuthenticated: true });
  },

  hydrate: async () => {
    // Prevent duplicate concurrent requests (e.g., from React StrictMode)
    if (hydratePromise) {
      await hydratePromise;
      return;
    }

    hydratePromise = (async () => {
      try {
        const { data } = await apiClient.post('/api/v1/auth/refresh');
        const { accessToken, permissions, user } = data.data;
        setAccessToken(accessToken);
        if (user) {
          set({ user, permissions: permissions ?? [], isAuthenticated: true });
        } else {
          const profileRes = await apiClient.get('/api/v1/users/me');
          set({ user: profileRes.data.data, permissions: permissions ?? [], isAuthenticated: true });
        }
      } catch {
        set({ user: null, permissions: [], isAuthenticated: false });
      } finally {
        set({ isLoading: false });
      }
    })();

    try {
      await hydratePromise;
    } finally {
      hydratePromise = null;
    }
  },
}));
