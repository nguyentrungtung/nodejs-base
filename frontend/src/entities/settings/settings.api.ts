import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@shared/api/client';
import type { Setting, UpdateSettingDto, EmailConfig, EmailTestResult, StorageConfig, StorageTestResult } from './settings.types';

const SETTINGS_KEY = ['settings'] as const;

export function useSettings(group?: string) {
  return useQuery({
    queryKey: group ? [...SETTINGS_KEY, group] : SETTINGS_KEY,
    queryFn: () =>
      apiClient
        .get<{ success: boolean; data: Setting[] }>('/api/v1/settings', {
          params: group ? { group } : undefined,
        })
        .then((r) => r.data.data),
    staleTime: 60_000,
  });
}

export function usePublicSettings() {
  return useQuery({
    queryKey: [...SETTINGS_KEY, 'public'],
    queryFn: () =>
      apiClient
        .get<{ success: boolean; data: Setting[] }>('/api/v1/settings/public')
        .then((r) => {
          const arr = r.data.data;
          const record: Record<string, any> = {};
          arr.forEach((s) => {
            record[s.key] = s.value;
          });
          return record;
        }),
    staleTime: 5 * 60_000, // 5 minutes
  });
}

export function useUpdateSetting() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ key, value }: { key: string; value: unknown }) =>
      apiClient
        .patch<{ success: boolean; data: Setting }>(`/api/v1/settings/${key}`, { value } as UpdateSettingDto)
        .then((r) => r.data.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: SETTINGS_KEY }),
  });
}

export function useTestEmailConnection() {
  return useMutation({
    mutationFn: (cfg: Partial<EmailConfig>) =>
      apiClient
        .post<{ success: boolean; data: EmailTestResult }>('/api/v1/settings/email/test', cfg)
        .then((r) => r.data.data),
  });
}

export function useTestStorageConnection() {
  return useMutation({
    mutationFn: (cfg: Partial<StorageConfig> & { provider: StorageConfig['provider'] }) =>
      apiClient
        .post<{ success: boolean; data: StorageTestResult }>('/api/v1/settings/storage/test', {
          provider: cfg.provider,
          region: cfg.region,
          endpoint: cfg.endpoint,
          bucket: cfg.bucket,
          accessKey: cfg.accessKey,
          secretKey: cfg.secretKey,
        })
        .then((r) => r.data.data),
  });
}
