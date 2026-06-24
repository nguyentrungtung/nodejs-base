import { usePermissions } from '@entities/role/role.api';
import type { Permission } from '@entities/role/role.types';

interface PermissionMatrixProps {
  selectedIds: string[];
  onChange: (ids: string[]) => void;
  disabled?: boolean;
}

function groupByModule(permissions: Permission[]): Record<string, Permission[]> {
  return permissions.reduce<Record<string, Permission[]>>((acc, p) => {
    (acc[p.module] ??= []).push(p);
    return acc;
  }, {});
}

export function PermissionMatrix({ selectedIds, onChange, disabled }: PermissionMatrixProps) {
  const { data: permissions = [], isLoading } = usePermissions();
  const grouped = groupByModule(permissions);

  const toggle = (id: string) => {
    if (selectedIds.includes(id)) {
      onChange(selectedIds.filter((x) => x !== id));
    } else {
      onChange([...selectedIds, id]);
    }
  };

  const toggleModule = (modulePerms: Permission[]) => {
    const moduleIds = modulePerms.map((p) => p.id);
    const allSelected = moduleIds.every((id) => selectedIds.includes(id));
    if (allSelected) {
      onChange(selectedIds.filter((id) => !moduleIds.includes(id)));
    } else {
      const merged = [...new Set([...selectedIds, ...moduleIds])];
      onChange(merged);
    }
  };

  if (isLoading) {
    return <div className="flex justify-center py-6"><div className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent" /></div>;
  }

  return (
    <div className="space-y-4">
      {Object.entries(grouped).map(([module, perms]) => {
        const moduleIds = perms.map((p) => p.id);
        const allSelected = moduleIds.every((id) => selectedIds.includes(id));
        const someSelected = moduleIds.some((id) => selectedIds.includes(id));

        return (
          <div key={module} className="rounded-md border">
            <div className="flex items-center gap-3 px-4 py-3 bg-muted/50 border-b">
              <input
                type="checkbox"
                checked={allSelected}
                ref={(el) => {
                  if (el) el.indeterminate = !allSelected && someSelected;
                }}
                onChange={() => !disabled && toggleModule(perms)}
                disabled={disabled}
                className="h-4 w-4 rounded border-input"
              />
              <span className="font-medium capitalize text-sm">{module}</span>
              <span className="text-xs text-muted-foreground ml-auto">
                {moduleIds.filter((id) => selectedIds.includes(id)).length}/{perms.length}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 p-3">
              {perms.map((p) => (
                <label
                  key={p.id}
                  className="flex items-start gap-2 cursor-pointer group"
                >
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(p.id)}
                    onChange={() => !disabled && toggle(p.id)}
                    disabled={disabled}
                    className="mt-0.5 h-4 w-4 rounded border-input"
                  />
                  <div>
                    <p className="text-xs font-mono text-foreground">{p.code}</p>
                    <p className="text-xs text-muted-foreground">{p.description}</p>
                  </div>
                </label>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
