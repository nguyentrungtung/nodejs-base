import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ChevronRight, Users, Shield, Settings, HardDrive,
  FileText, Bell, Key, Check,
} from 'lucide-react';
import { clsx } from 'clsx';
import { toast } from 'sonner';
import { Button } from '@shared/ui/button';
import { useRole, usePermissions, useAssignPermissions } from '@entities/role/role.api';
import type { Permission } from '@entities/role/role.types';

const MODULE_META: Record<string, {
  icon: React.ComponentType<{ className?: string }>;
}> = {
  user:         { icon: Users },
  role:         { icon: Shield },
  permission:   { icon: Key },
  settings:     { icon: Settings },
  storage:      { icon: HardDrive },
  audit:        { icon: FileText },
  notification: { icon: Bell },
};

function PermissionToggle({
  permission,
  checked,
  onChange,
  disabled,
}: {
  permission: Permission;
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  const actionParts = permission.code.split('.').slice(1);
  const label = actionParts.map((s) => s.charAt(0).toUpperCase() + s.slice(1)).join(' ');

  return (
    <button
      type="button"
      onClick={() => !disabled && onChange(!checked)}
      disabled={disabled}
      title={permission.description}
      className={clsx(
        'flex items-center gap-2 px-3 py-1.5 rounded-md border text-sm font-medium transition-all select-none',
        checked
          ? 'bg-primary text-primary-foreground border-primary shadow-sm'
          : 'bg-background text-foreground border-border hover:border-primary/50 hover:bg-accent',
        disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer',
      )}
    >
      <span>{label}</span>
      <div className={clsx(
        'flex items-center justify-center h-4 w-4 rounded-full transition-colors shrink-0',
        checked ? 'bg-white/25' : 'bg-muted',
      )}>
        {checked && <Check className="h-2.5 w-2.5" />}
      </div>
    </button>
  );
}

function ModuleCard({
  module,
  permissions,
  selectedIds,
  onToggle,
  disabled,
}: {
  module: string;
  permissions: Permission[];
  selectedIds: Set<string>;
  onToggle: (id: string, checked: boolean) => void;
  disabled?: boolean;
}) {
  const meta = MODULE_META[module] ?? { icon: Key };
  const Icon = meta.icon;
  const activeCount = permissions.filter((p) => selectedIds.has(p.id)).length;
  const { t } = useTranslation();

  return (
    <div className="rounded-xl border bg-card p-6 space-y-4 shadow-sm">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
            <Icon className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h3 className="font-semibold text-base leading-tight">
              {t(`ui.roles.module${module.charAt(0).toUpperCase() + module.slice(1)}` as any, module)}
            </h3>
            <p className="text-sm text-muted-foreground">
              {t(`ui.roles.module${module.charAt(0).toUpperCase() + module.slice(1)}Desc` as any, '')}
            </p>
          </div>
        </div>
        <span className="text-xs font-semibold tracking-wide text-muted-foreground whitespace-nowrap uppercase">
          {activeCount} {t('ui.roles.activePermissions')}
        </span>
      </div>
      <div className="flex flex-wrap gap-2">
        {permissions.map((p) => (
          <PermissionToggle
            key={p.id}
            permission={p}
            checked={selectedIds.has(p.id)}
            onChange={(v) => onToggle(p.id, v)}
            disabled={disabled}
          />
        ))}
      </div>
    </div>
  );
}

export function EditRolePage() {
  const { id } = useParams<{ id: string }>();
  const { data: role, isLoading: roleLoading } = useRole(id ?? '');
  const { data: allPermissions = [], isLoading: permsLoading } = usePermissions();
  const assign = useAssignPermissions(id ?? '');
  const { t } = useTranslation();

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isDirty, setIsDirty] = useState(false);

  useEffect(() => {
    if (role) {
      setSelectedIds(new Set(role.permissions.map((p) => p.id)));
      setIsDirty(false);
    }
  }, [role]);

  const handleToggle = (permId: string, checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) next.add(permId);
      else next.delete(permId);
      return next;
    });
    setIsDirty(true);
  };

  const handleDiscard = () => {
    if (role) {
      setSelectedIds(new Set(role.permissions.map((p) => p.id)));
      setIsDirty(false);
    }
  };

  const handleSave = async () => {
    try {
      await assign.mutateAsync({ permissionIds: Array.from(selectedIds) });
      toast.success(t('ui.roles.permissionsSaved'));
      setIsDirty(false);
    } catch {
      toast.error(t('ui.roles.permissionsSaveFailed'));
    }
  };

  // Group flat permissions list by module for display
  const grouped = allPermissions.reduce<Record<string, Permission[]>>((acc, p) => {
    (acc[p.module] ??= []).push(p);
    return acc;
  }, {});

  const isLoading = roleLoading || permsLoading;

  if (!id) return <p className="text-muted-foreground">Invalid role ID.</p>;

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-1 text-sm text-muted-foreground">
        <Link to="/roles" className="hover:text-foreground transition-colors">
          {t('ui.roles.title')}
        </Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <span className="text-foreground font-medium">{role?.name ?? '...'}</span>
        <ChevronRight className="h-3.5 w-3.5" />
        <span>{t('ui.roles.editTitle')}</span>
      </nav>

      {/* Page header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {role ? `${role.name} — ${t('ui.roles.editTitle')}` : '...'}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t('ui.roles.editDesc')}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0 pt-1">
          <Button
            variant="outline"
            onClick={handleDiscard}
            disabled={!isDirty || assign.isPending}
          >
            {t('ui.common.cancel')}
          </Button>
          <Button
            onClick={handleSave}
            loading={assign.isPending}
            disabled={!isDirty}
          >
            {t('ui.roles.savePermissions')}
          </Button>
        </div>
      </div>

      {/* Module permission cards */}
      {isLoading ? (
        <div className="flex justify-center py-16">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        </div>
      ) : (
        <div className="space-y-4">
          {Object.entries(grouped).map(([module, perms]) => (
            <ModuleCard
              key={module}
              module={module}
              permissions={perms}
              selectedIds={selectedIds}
              onToggle={handleToggle}
              disabled={role?.isSystem}
            />
          ))}
        </div>
      )}
    </div>
  );
}
