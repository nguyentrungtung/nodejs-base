import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Plus, Pencil, Trash2, Eye, EyeOff, ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@shared/ui/button';
import { Input } from '@shared/ui/input';
import { ConfirmDialog } from '@shared/ui/ConfirmDialog';
import { BreadcrumbNav } from '@shared/ui/BreadcrumbNav';
import { CategoryBadge } from './CategoryBadge';
import { useEmailTemplates, useDeleteEmailTemplate, useToggleEmailTemplateActive } from '../model/use-email-templates';
import { useEmailTemplateCategories } from '@features/email-template-category/model/use-email-template-categories';
import type { EmailTemplateSummary } from '@entities/email-template/types';

export function EmailTemplateListPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [activeFilter, setActiveFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [page, setPage] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState<EmailTemplateSummary | null>(null);

  const { data: categories = [] } = useEmailTemplateCategories();
  const { data, isLoading } = useEmailTemplates({
    search: search || undefined,
    categoryId: categoryId || undefined,
    isActive: activeFilter === 'all' ? undefined : activeFilter === 'active',
    includeInactive: activeFilter !== 'active',
    page,
    size: 20,
  });

  const deleteMutation = useDeleteEmailTemplate();
  const toggleMutation = useToggleEmailTemplateActive();

  const items = data?.items ?? [];
  const totalPages = data?.totalPages ?? 1;

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await deleteMutation.mutateAsync(deleteTarget.id);
    setDeleteTarget(null);
  };

  const handleToggle = (tpl: EmailTemplateSummary) => {
    toggleMutation.mutate({ id: tpl.id, isActive: !tpl.isActive });
  };

  return (
    <div className="p-6 space-y-4">
      <BreadcrumbNav items={[{ label: t('ui.emailTemplates.breadcrumb.list') }]} />
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{t('ui.emailTemplates.title')}</h1>
        <Button size="sm" onClick={() => navigate('/email-templates/new')}>
          <Plus size={14} className="mr-1.5" />
          {t('ui.emailTemplates.newTemplate')}
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <Input
          placeholder={t('ui.emailTemplates.searchPlaceholder')}
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          className="max-w-xs"
        />
        <select
          value={categoryId}
          onChange={(e) => { setCategoryId(e.target.value); setPage(1); }}
          className="border rounded-md px-3 py-2 text-sm bg-background"
        >
          <option value="">{t('ui.emailTemplates.allCategories')}</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.id}>{cat.name}</option>
          ))}
        </select>
        <select
          value={activeFilter}
          onChange={(e) => { setActiveFilter(e.target.value as typeof activeFilter); setPage(1); }}
          className="border rounded-md px-3 py-2 text-sm bg-background"
        >
          <option value="all">{t('ui.emailTemplates.allStatus')}</option>
          <option value="active">{t('ui.emailTemplates.activeOnly')}</option>
          <option value="inactive">{t('ui.emailTemplates.inactiveOnly')}</option>
        </select>
      </div>

      {/* Table */}
      {isLoading ? (
        <p className="text-sm text-muted-foreground">{t('ui.emailTemplates.loading')}</p>
      ) : items.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('ui.emailTemplates.empty')}</p>
      ) : (
        <div className="rounded-lg border overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-muted/50">
              <tr>
                <th className="text-left px-4 py-3 font-medium">{t('ui.emailTemplates.colName')}</th>
                <th className="text-left px-4 py-3 font-medium">{t('ui.emailTemplates.colCategory')}</th>
                <th className="text-left px-4 py-3 font-medium">{t('ui.emailTemplates.colLayout')}</th>
                <th className="text-left px-4 py-3 font-medium">{t('ui.emailTemplates.colParams')}</th>
                <th className="text-left px-4 py-3 font-medium">{t('ui.emailTemplates.colStatus')}</th>
                <th className="text-right px-4 py-3 font-medium">{t('ui.emailTemplates.colActions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {items.map((tpl) => (
                <tr key={tpl.id} className="hover:bg-muted/30 transition-colors">
                  <td className="px-4 py-3">
                    <p className="font-medium">{tpl.name}</p>
                    <p className="text-xs text-muted-foreground truncate max-w-xs">{tpl.subject}</p>
                  </td>
                  <td className="px-4 py-3">
                    <CategoryBadge slug={tpl.category.slug} name={tpl.category.name} />
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">
                    {tpl.layoutType === 'container'
                      ? t('ui.emailTemplates.layoutContainer')
                      : t('ui.emailTemplates.layoutFull')}
                  </td>
                  <td className="px-4 py-3 text-xs">{tpl.paramCount}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                      tpl.isActive ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'
                    }`}>
                      {tpl.isActive ? t('ui.emailTemplates.statusActive') : t('ui.emailTemplates.statusInactive')}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => handleToggle(tpl)}
                        disabled={toggleMutation.isPending}
                        title={tpl.isActive ? t('ui.emailTemplates.statusInactive') : t('ui.emailTemplates.statusActive')}
                      >
                        {tpl.isActive ? <EyeOff size={14} /> : <Eye size={14} />}
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => navigate(`/email-templates/${tpl.id}/edit`)}
                        title={t('ui.common.edit')}
                      >
                        <Pencil size={14} />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => setDeleteTarget(tpl)}
                        title={t('ui.common.delete')}
                        className="text-red-500 hover:text-red-700"
                      >
                        <Trash2 size={14} />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-end gap-2">
          <Button size="sm" variant="outline" onClick={() => setPage(p => p - 1)} disabled={page <= 1}>
            <ChevronLeft size={14} />
          </Button>
          <span className="text-sm text-muted-foreground">
            {t('ui.emailTemplates.pageOf', { page, total: totalPages })}
          </span>
          <Button size="sm" variant="outline" onClick={() => setPage(p => p + 1)} disabled={page >= totalPages}>
            <ChevronRight size={14} />
          </Button>
        </div>
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        title={t('ui.emailTemplates.deleteTitle')}
        description={t('ui.emailTemplates.deleteDesc', { name: deleteTarget?.name ?? '' })}
        confirmLabel={t('ui.common.delete')}
        destructive
        loading={deleteMutation.isPending}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
