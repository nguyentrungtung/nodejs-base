import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@shared/api/client';
import type { Folder, FolderAncestor, CreateFolderDto, UpdateFolderDto } from './folder.types';

const FOLDERS_KEY = ['folders'] as const;

export function useFolders(parentId?: string | null) {
  return useQuery({
    queryKey: [...FOLDERS_KEY, parentId ?? 'root'],
    queryFn: () => {
      const params: Record<string, string> = { parentId: parentId ?? 'null' };
      return apiClient
        .get<{ success: boolean; data: Folder[] }>('/api/v1/folders', { params })
        .then((r) => r.data.data);
    },
    enabled: parentId !== undefined,
    staleTime: 60_000,
  });
}

export function useCreateFolder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dto: CreateFolderDto) =>
      apiClient
        .post<{ success: boolean; data: Folder }>('/api/v1/folders', dto)
        .then((r) => r.data.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: FOLDERS_KEY });
    },
  });
}

export function useUpdateFolder(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dto: UpdateFolderDto) =>
      apiClient
        .patch<{ success: boolean; data: Folder }>(`/api/v1/folders/${id}`, dto)
        .then((r) => r.data.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: FOLDERS_KEY });
    },
  });
}

export function useDeleteFolder(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => apiClient.delete(`/api/v1/folders/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: FOLDERS_KEY });
      qc.invalidateQueries({ queryKey: ['files'] });
    },
  });
}

export function useMoveFolder(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (targetParentId: string | null) =>
      apiClient
        .patch<{ success: boolean; data: Folder }>(`/api/v1/folders/${id}/move`, { targetParentId })
        .then((r) => r.data.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: FOLDERS_KEY });
    },
  });
}

export function useFolderAncestors(id: string | null) {
  return useQuery({
    queryKey: [...FOLDERS_KEY, id, 'ancestors'],
    queryFn: () =>
      apiClient
        .get<{ success: boolean; data: FolderAncestor[] }>(`/api/v1/folders/${id}/ancestors`)
        .then((r) => r.data.data),
    enabled: id !== null,
    staleTime: 60_000,
  });
}
