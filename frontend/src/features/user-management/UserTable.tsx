import { useState } from 'react';
import { MoreVertical, Pencil, Trash2, KeyRound } from 'lucide-react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { DataTable } from '@shared/ui/data-table';
import { ConfirmDialog } from '@shared/ui/ConfirmDialog';
import { Button } from '@shared/ui/button';
import { Can } from '@shared/ui/Can';
import { UserStatusBadge } from './UserStatusBadge';
import { useUsers, useDeleteUser, useSendPasswordReset } from '@entities/user/user.api';
import type { UserSummary } from '@entities/user/user.types';

export function UserTable() {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<UserSummary | null>(null);
  const { t } = useTranslation();

  const { data, isLoading } = useUsers({ page, size: 10, search: search || undefined });
  const deleteUser = useDeleteUser();
  const sendReset = useSendPasswordReset();

  const users = data?.items ?? [];
  const total = data?.meta?.total ?? 0;

  const columns = [
    {
      key: 'user',
      header: t('ui.users.user', { defaultValue: 'Người dùng' }),
      cell: (row: UserSummary) => (
        <div>
          <p className="font-medium">{row.firstName} {row.lastName}</p>
          {row.username && <p className="text-xs text-muted-foreground">@{row.username}</p>}
        </div>
      ),
    },
    {
      key: 'contact',
      header: t('ui.users.contact', { defaultValue: 'Liên hệ' }),
      cell: (row: UserSummary) => (
        <span className="text-sm">{row.email}</span>
      ),
    },
    {
      key: 'roles',
      header: t('ui.users.roles'),
      cell: (row: UserSummary) => (
        <span className="text-sm">
          {row.roles.map((r) => r.name).join(', ') || '—'}
        </span>
      ),
    },
    {
      key: 'status',
      header: t('ui.users.status'),
      cell: (row: UserSummary) => <UserStatusBadge status={row.status} />,
    },
    {
      key: 'ranking',
      header: t('ui.users.ranking', { defaultValue: 'Hạng / Điểm' }),
      cell: (row: UserSummary) => (
        <div>
          <p className="font-medium text-sm">{row.ranking || '—'}</p>
          <p className="text-xs text-muted-foreground">{row.points} pts</p>
        </div>
      ),
    },
    {
      key: 'storageUsed',
      header: t('ui.users.storageUsed', { defaultValue: 'Dung lượng' }),
      cell: (row: UserSummary) => {
        const bytes = row.storageUsedBytes ?? 0;
        if (bytes === 0) return <span className="text-xs text-muted-foreground">—</span>;
        if (bytes < 1024 * 1024) return <span className="text-xs">{(bytes / 1024).toFixed(1)} KB</span>;
        return <span className="text-xs">{(bytes / (1024 * 1024)).toFixed(1)} MB</span>;
      },
    },
    {
      key: 'lastLoginAt',
      header: t('ui.users.lastLogin', { defaultValue: 'Đăng nhập cuối' }),
      cell: (row: UserSummary) =>
        row.lastLoginAt ? new Date(row.lastLoginAt).toLocaleDateString('vi-VN') : '—',
    },
    {
      key: 'createdAt',
      header: t('ui.users.createdAt'),
      cell: (row: UserSummary) =>
        new Date(row.createdAt).toLocaleDateString('vi-VN'),
    },
    {
      key: 'actions',
      header: '',
      cell: (row: UserSummary) => (
        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <Button variant="ghost" size="icon">
              <MoreVertical className="h-4 w-4" />
            </Button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content className="z-50 min-w-36 rounded-md border bg-popover shadow-md p-1" align="end">
              <Can permission="user.update.all">
                <DropdownMenu.Item
                  className="flex items-center gap-2 rounded-sm px-3 py-2 text-sm cursor-pointer hover:bg-accent outline-none"
                  onSelect={() => navigate(`/users/${row.id}`)}
                >
                  <Pencil className="h-4 w-4" />
                  {t('ui.common.edit')}
                </DropdownMenu.Item>
              </Can>
              <Can permission="user.update.all">
                <DropdownMenu.Item
                  className="flex items-center gap-2 rounded-sm px-3 py-2 text-sm cursor-pointer hover:bg-accent outline-none"
                  onSelect={() => sendReset.mutate(row.email)}
                >
                  <KeyRound className="h-4 w-4" />
                  {t('ui.users.sendResetLink')}
                </DropdownMenu.Item>
              </Can>
              <Can permission="user.delete">
                <DropdownMenu.Item
                  className="flex items-center gap-2 rounded-sm px-3 py-2 text-sm text-destructive cursor-pointer hover:bg-accent outline-none"
                  onSelect={() => setDeleteTarget(row)}
                >
                  <Trash2 className="h-4 w-4" />
                  {t('ui.common.delete')}
                </DropdownMenu.Item>
              </Can>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      ),
    },
  ];

  return (
    <>
      <DataTable
        columns={columns}
        data={users}
        loading={isLoading}
        searchable
        searchPlaceholder={t('ui.users.searchPlaceholder')}
        onSearch={setSearch}
        page={page}
        pageSize={10}
        totalCount={total}
        onPageChange={setPage}
        emptyMessage={t('ui.users.emptyMessage')}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        title={t('ui.users.deleteTitle', { name: deleteTarget?.displayName })}
        description={t('ui.common.deleteWarning')}
        confirmLabel={t('ui.common.delete')}
        destructive
        loading={deleteUser.isPending}
        onConfirm={() => {
          if (deleteTarget) deleteUser.mutate(deleteTarget.id, { onSuccess: () => setDeleteTarget(null) });
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  );
}
