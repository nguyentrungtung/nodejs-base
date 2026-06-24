import { useState } from 'react';
import { MoreVertical, Pencil, Trash2 } from 'lucide-react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { DataTable } from '@shared/ui/data-table';
import { ConfirmDialog } from '@shared/ui/ConfirmDialog';
import { Button } from '@shared/ui/button';
import { Can } from '@shared/ui/Can';
import { useRoles, useDeleteRole } from '@entities/role/role.api';
import type { Role } from '@entities/role/role.types';

export function RoleTable() {
  const navigate = useNavigate();
  const { data: roles = [], isLoading } = useRoles();
  const deleteRole = useDeleteRole();
  const [deleteTarget, setDeleteTarget] = useState<Role | null>(null);
  const { t } = useTranslation();

  const columns = [
    {
      key: 'code',
      header: 'Code',
      cell: (row: Role) => (
        <span className="font-mono text-xs bg-muted px-2 py-0.5 rounded">{row.code}</span>
      ),
    },
    { key: 'name', header: t('ui.roles.roleName') },
    {
      key: 'isSystem',
      header: t('ui.roles.type'),
      cell: (row: Role) =>
        row.isSystem ? (
          <span className="text-xs bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400 rounded-full px-2 py-0.5">
            {t('ui.roles.system')}
          </span>
        ) : (
          <span className="text-xs text-muted-foreground">{t('ui.roles.custom')}</span>
        ),
    },
    {
      key: 'permissions',
      header: t('ui.roles.permissions'),
      cell: (row: Role) => (
        <span className="text-sm text-muted-foreground">
          {t('ui.roles.permissionsCount', { count: row.permissionCount ?? row.permissions?.length ?? 0 })}
        </span>
      ),
    },
    {
      key: 'actions',
      header: '',
      cell: (row: Role) => (
        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <Button variant="ghost" size="icon">
              <MoreVertical className="h-4 w-4" />
            </Button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content className="z-50 min-w-36 rounded-md border bg-popover shadow-md p-1" align="end">
              <Can permission="role.update">
                <DropdownMenu.Item
                  className="flex items-center gap-2 rounded-sm px-3 py-2 text-sm cursor-pointer hover:bg-accent outline-none"
                  onSelect={() => navigate(`/roles/${row.id}`)}
                >
                  <Pencil className="h-4 w-4" />
                  {t('ui.common.edit')}
                </DropdownMenu.Item>
              </Can>
              {!row.isSystem && (
                <Can permission="role.delete">
                  <DropdownMenu.Item
                    className="flex items-center gap-2 rounded-sm px-3 py-2 text-sm text-destructive cursor-pointer hover:bg-accent outline-none"
                    onSelect={() => setDeleteTarget(row)}
                  >
                    <Trash2 className="h-4 w-4" />
                    {t('ui.common.delete')}
                  </DropdownMenu.Item>
                </Can>
              )}
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      ),
    },
  ];

  const [searchQuery, setSearchQuery] = useState('');

  const filteredRoles = roles.filter((r) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return r.name.toLowerCase().includes(q) || r.code.toLowerCase().includes(q);
  });

  return (
    <>
      <DataTable
        columns={columns}
        data={filteredRoles}
        loading={isLoading}
        searchable
        onSearch={setSearchQuery}
        searchPlaceholder={t('ui.roles.searchPlaceholder')}
        emptyMessage={t('ui.roles.emptyMessage')}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        title={t('ui.roles.deleteTitle', { name: deleteTarget?.name })}
        description={t('ui.roles.deleteWarning')}
        confirmLabel={t('ui.common.delete')}
        destructive
        loading={deleteRole.isPending}
        onConfirm={() => {
          if (deleteTarget) deleteRole.mutate(deleteTarget.id, { onSuccess: () => setDeleteTarget(null) });
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  );
}
