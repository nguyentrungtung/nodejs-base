import { useQuery, useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@shared/api/client';
import type { FileMeta, FileFilterParams, UpdateFileDto } from './file.types';

interface PaginatedFiles {
  data: FileMeta[];
  meta: { page: number; size: number; total: number; totalPages: number };
}

const FILES_KEY = ['files'] as const;

export function useFiles(params: FileFilterParams) {
  const query: Record<string, unknown> = {
    page: params.page,
    size: params.size,
  };
  if (params.search) query['search'] = params.search;
  if (params.category && params.category !== 'all') query['category'] = params.category;
  if (params.folderId !== undefined) query['folderId'] = params.folderId ?? 'null';

  return useQuery({
    queryKey: [...FILES_KEY, params],
    queryFn: () =>
      apiClient
        .get<{ success: boolean; data: FileMeta[]; meta: PaginatedFiles['meta'] }>(
          '/api/v1/files',
          { params: query }
        )
        .then((r) => ({ data: r.data.data, meta: r.data.meta })),
    staleTime: 30_000,
  });
}

export function useFile(id: string) {
  return useQuery({
    queryKey: [...FILES_KEY, id],
    queryFn: () =>
      apiClient
        .get<{ success: boolean; data: FileMeta }>(`/api/v1/files/${id}`)
        .then((r) => r.data.data),
    enabled: !!id,
  });
}

export function useUploadFile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      file,
      folderId,
      onProgress,
    }: {
      file: File;
      folderId?: string | null;
      onProgress?: (pct: number) => void;
    }) => {
      const fd = new FormData();
      fd.append('file', file);
      if (folderId) fd.append('folderId', folderId);
      return apiClient
        .post<{ success: boolean; data: FileMeta }>('/api/v1/files/upload', fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
          onUploadProgress: (e) => {
            if (onProgress && e.total) {
              onProgress(Math.round((e.loaded / e.total) * 100));
            }
          },
        })
        .then((r) => r.data.data);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: FILES_KEY });
    },
  });
}

export function useUpdateFile(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: UpdateFileDto) =>
      apiClient
        .patch<{ success: boolean; data: FileMeta }>(`/api/v1/files/${id}`, data)
        .then((r) => r.data.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: FILES_KEY });
      qc.invalidateQueries({ queryKey: [...FILES_KEY, id] });
    },
  });
}

export function useDeleteFile(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => apiClient.delete(`/api/v1/files/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: FILES_KEY });
    },
  });
}

export function useBulkDeleteFiles() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (ids: string[]) =>
      apiClient
        .post<{ success: boolean; data: { deleted: number; failed: string[] } }>(
          '/api/v1/files/bulk-delete',
          { ids }
        )
        .then((r) => r.data.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: FILES_KEY });
    },
  });
}

export function useBulkMoveFiles() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ ids, folderId }: { ids: string[]; folderId: string | null }) =>
      apiClient
        .post<{ success: boolean; data: { moved: number } }>('/api/v1/files/bulk-move', {
          ids,
          folderId,
        })
        .then((r) => r.data.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: FILES_KEY });
    },
  });
}

export function useCreateShareLink(fileId: string) {
  return useMutation({
    mutationFn: (expiryDays?: number) =>
      apiClient
        .post<{ success: boolean; data: { token: string; expiresAt: string; shareUrl: string } }>(
          `/api/v1/files/${fileId}/share`,
          { expiryDays }
        )
        .then((r) => r.data.data),
  });
}

export function useRevokeShareLink(fileId: string) {
  return useMutation({
    mutationFn: (token: string) =>
      apiClient.delete(`/api/v1/files/${fileId}/share/${token}`),
  });
}

export function useInfiniteFiles(params: Omit<FileFilterParams, 'page'> & { size?: number }) {
  const size = params.size ?? 20;
  return useInfiniteQuery({
    queryKey: [...FILES_KEY, 'infinite', params],
    queryFn: ({ pageParam }) => {
      const query: Record<string, unknown> = { size };
      if (params.search) query['search'] = params.search;
      if (params.category && params.category !== 'all') query['category'] = params.category;
      if (params.folderId !== undefined) query['folderId'] = params.folderId ?? 'null';
      if (pageParam) query['cursor'] = pageParam;
      return apiClient
        .get<{ success: boolean; data: FileMeta[]; meta: { nextCursor: string | null; total: number } }>(
          '/api/v1/files',
          { params: query }
        )
        .then((r) => ({ data: r.data.data, nextCursor: r.data.meta?.nextCursor ?? null, total: r.data.meta?.total ?? 0 }));
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    staleTime: 30_000,
  });
}

export function useStorageStats() {
  return useQuery({
    queryKey: ['storage-stats'],
    queryFn: () =>
      apiClient
        .get<{ success: boolean; data: {
          totalFiles: number;
          totalBytes: number;
          byProvider: { provider: string; count: number; bytes: number }[];
          byCategory: { category: string; count: number; bytes: number }[];
        } }>('/api/v1/files/stats')
        .then((r) => r.data.data),
    staleTime: 60_000,
  });
}

export function useFilePresignedUrl(id: string, ttl = 3600) {
  return useQuery({
    queryKey: [...FILES_KEY, id, 'url', ttl],
    queryFn: () =>
      apiClient
        .get<{ success: boolean; data: { url: string; expiresAt: string } }>(
          `/api/v1/files/${id}/url`,
          { params: { ttl } }
        )
        .then((r) => r.data.data),
    enabled: !!id,
    staleTime: (ttl - 60) * 1000, // refresh 1 min before expiry
  });
}

export function useUploadConfig() {
  return useQuery({
    queryKey: ['upload-config'],
    queryFn: () =>
      apiClient
        .get<{ success: boolean; data: { method: 'multipart' | 'presigned'; provider: string } }>(
          '/api/v1/files/upload-config'
        )
        .then((r) => r.data.data),
    staleTime: 60_000,
  });
}
