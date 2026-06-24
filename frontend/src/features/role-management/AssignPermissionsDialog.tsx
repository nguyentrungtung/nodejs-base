import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@shared/api/client';
import { Button } from '@shared/ui/button';
import { useState } from 'react';
import { toast } from 'sonner';

interface Props {
  roleId: string;
  roleName: string;
  onClose: () => void;
}

export function AssignPermissionsDialog({ roleId, roleName, onClose }: Props) {
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<string[]>([]);

  const { data: permsByModule, isLoading } = useQuery({
    queryKey: ['permissions'],
    queryFn: () => apiClient.get('/api/v1/permissions').then(r => r.data.data),
  });

  const assign = useMutation({
    mutationFn: () =>
      apiClient.post(`/api/v1/roles/${roleId}/permissions`, { permissionIds: selected }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['roles'] });
      toast.success(`Đã gán ${selected.length} quyền cho "${roleName}"`);
      onClose();
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { error?: { message?: string } } } })
          ?.response?.data?.error?.message ?? 'Gán quyền thất bại';
      toast.error(msg);
    },
  });

  if (isLoading) return <p className="text-sm text-muted-foreground">Loading permissions...</p>;

  const allPerms = Object.values(
    (permsByModule ?? {}) as Record<string, Array<{ id: string; code: string }>>,
  ).flat();

  const toggle = (id: string) =>
    setSelected(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));

  return (
    <div className="space-y-4">
      <h3 className="font-semibold">Assign Permissions to "{roleName}"</h3>
      <div className="space-y-2 max-h-64 overflow-y-auto border rounded p-3">
        {allPerms.map(p => (
          <label key={p.id} className="flex items-center gap-2 cursor-pointer hover:bg-muted rounded px-1">
            <input
              type="checkbox"
              checked={selected.includes(p.id)}
              onChange={() => toggle(p.id)}
            />
            <span className="text-sm font-mono">{p.code}</span>
          </label>
        ))}
      </div>
      <div className="flex gap-2">
        <Button onClick={() => assign.mutate()} loading={assign.isPending} disabled={selected.length === 0}>
          Assign {selected.length} Permission{selected.length !== 1 ? 's' : ''}
        </Button>
        <Button variant="outline" onClick={onClose}>Cancel</Button>
      </div>
    </div>
  );
}
