import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@shared/api/client';
import type { UserSummary, UserProfile, CreateUserDto, UpdateUserDto, PaginatedUsers } from './user.types';

const USERS_KEY = ['users'] as const;

interface ListUsersParams {
  page?: number;
  size?: number;
  search?: string;
}

export function useUsers(params: ListUsersParams = {}) {
  return useQuery({
    queryKey: [...USERS_KEY, params],
    queryFn: () =>
      apiClient
        .get<{ success: boolean; data: PaginatedUsers }>('/api/v1/users', { params })
        .then((r) => r.data.data),
    staleTime: 30_000,
  });
}

export function useUser(id: string) {
  return useQuery({
    queryKey: [...USERS_KEY, id],
    queryFn: () =>
      apiClient
        .get<{ success: boolean; data: UserProfile }>(`/api/v1/users/${id}`)
        .then((r) => r.data.data),
    enabled: !!id,
  });
}

export function useCreateUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dto: CreateUserDto) =>
      apiClient.post<{ success: boolean; data: UserProfile }>('/api/v1/users', dto).then((r) => r.data.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: USERS_KEY }),
  });
}

export function useUpdateUser(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dto: UpdateUserDto) =>
      apiClient.patch<{ success: boolean; data: UserProfile }>(`/api/v1/users/${id}`, dto).then((r) => r.data.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: USERS_KEY });
      qc.invalidateQueries({ queryKey: [...USERS_KEY, id] });
    },
  });
}

export function useDeleteUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/api/v1/users/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: USERS_KEY }),
  });
}

export function useSendPasswordReset() {
  return useMutation({
    mutationFn: (email: string) =>
      apiClient.post('/api/v1/auth/forgot-password', { email }),
  });
}
