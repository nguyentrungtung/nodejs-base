import type { ExportConfig } from '@common/export';
import type { UserSummary } from './user.types';
import { listAllUsersForExport } from './user.repository';

const STATUS_LABELS: Record<string, string> = {
  active: 'Hoạt động',
  suspended: 'Tạm khóa',
  banned: 'Bị cấm',
};

function formatStatus(v: unknown): string {
  return STATUS_LABELS[v as string] ?? (v as string) ?? '';
}

function formatDateVN(v: unknown): string {
  if (!v) return '';
  const d = new Date(v as string | Date);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
}

export const userExportConfig: ExportConfig<UserSummary> = {
  sheetName: 'Danh sách người dùng',
  filename: 'users-export',
  columns: [
    { header: 'STT', key: '__index', width: 6, format: (_, __, i) => i + 1 },
    {
      header: 'Họ tên',
      key: 'displayName',
      width: 28,
      format: (v, row) => {
        const r = row as UserSummary;
        return (v as string | null) ?? `${r.firstName} ${r.lastName}`.trim();
      },
    },
    { header: 'Email', key: 'email', width: 32 },
    { header: 'Trạng thái', key: 'status', width: 14, format: formatStatus },
    {
      header: 'Vai trò',
      key: 'roles',
      width: 30,
      format: (v) => (v as Array<{ name: string }>).map((r) => r.name).join(', '),
    },
    { header: 'Ngày tạo', key: 'createdAt', width: 14, format: formatDateVN },
  ],
  fetcher: (filters) => listAllUsersForExport(filters),
};
