import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@shared/api/client';
import type { Role, Permission, CreateRoleDto, UpdateRoleDto, AssignPermissionsDto, PermissionGroup } from './role.types';

const ROLES_KEY = ['roles'] as const;
const PERMISSIONS_KEY = ['permissions'] as const;

export function useRoles() {
  return useQuery({
    queryKey: ROLES_KEY,
    queryFn: () =>
      apiClient
        .get<{ success: boolean; data: { items: Role[] } | Role[] }>('/api/v1/roles')
        .then((r) => {
          const d = r.data.data;
          return Array.isArray(d) ? d : d.items ?? [];
        }),
    staleTime: 30_000,
  });
}

export function useRole(id: string) {
  return useQuery({
    queryKey: [...ROLES_KEY, id],
    queryFn: () =>
      apiClient.get<{ success: boolean; data: Role }>(`/api/v1/roles/${id}`).then((r) => r.data.data),
    enabled: !!id,
  });
}

export function usePermissions() {
  return useQuery({
    queryKey: PERMISSIONS_KEY,
    queryFn: () =>
      apiClient
        .get<{ success: boolean; data: Record<string, Array<{ id: string; code: string; description: string }>> | Permission[] }>('/api/v1/permissions')
        .then((r) => {
          const raw = r.data.data;
          if (Array.isArray(raw)) return raw as Permission[];
          // Backend returns grouped: { module: [{id, code, description}] }
          return Object.entries(raw).flatMap(([module, perms]) =>
            perms.map((p) => ({
              id: p.id,
              code: p.code,
              module,
              action: p.code.replace(`${module}.`, ''),
              description: p.description,
            } satisfies Permission))
          );
        }),
    staleTime: 5 * 60_000,
  });
}

export function useCreateRole() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dto: CreateRoleDto) =>
      apiClient.post<{ success: boolean; data: Role }>('/api/v1/roles', dto).then((r) => r.data.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ROLES_KEY }),
  });
}

export function useUpdateRole(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dto: UpdateRoleDto) =>
      apiClient.patch<{ success: boolean; data: Role }>(`/api/v1/roles/${id}`, dto).then((r) => r.data.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ROLES_KEY });
      qc.invalidateQueries({ queryKey: [...ROLES_KEY, id] });
    },
  });
}

export function useDeleteRole() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/api/v1/roles/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ROLES_KEY }),
  });
}

export function useAssignPermissions(roleId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dto: AssignPermissionsDto) =>
      apiClient.post(`/api/v1/roles/${roleId}/permissions`, dto),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ROLES_KEY });
      qc.invalidateQueries({ queryKey: [...ROLES_KEY, roleId] });
    },
  });
}
