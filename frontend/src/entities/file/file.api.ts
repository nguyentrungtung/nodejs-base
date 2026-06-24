import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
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
