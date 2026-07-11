import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pencil, Trash2, Plus } from 'lucide-react';
import { Button } from '@shared/ui/button';
import { ConfirmDialog } from '@shared/ui/ConfirmDialog';
import { BreadcrumbNav } from '@shared/ui/BreadcrumbNav';
import { useEmailTemplateCategories, useDeleteCategory } from '../model/use-email-template-categories';
import { CategoryFormModal } from './CategoryFormModal';
import type { EmailTemplateCategory } from '@entities/email-template/types';

export function CategoryListPage() {
  const { t } = useTranslation();
  const { data: categories = [], isLoading } = useEmailTemplateCategories();
  const deleteMutation = useDeleteCategory();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<EmailTemplateCategory | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<EmailTemplateCategory | null>(null);

  const openCreate = () => { setEditing(null); setModalOpen(true); };
  const openEdit = (cat: EmailTemplateCategory) => { setEditing(cat); setModalOpen(true); };
  const handleClose = () => { setModalOpen(false); setEditing(null); };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await deleteMutation.mutateAsync(deleteTarget.id);
    setDeleteTarget(null);
  };

  return (
    <div className="p-6 max-w-3xl mx-auto">
      <BreadcrumbNav
        className="mb-4"
        items={[
          { label: t('ui.emailTemplates.breadcrumb.list'), href: '/email-templates' },
          { label: t('ui.emailTemplates.breadcrumb.categories') },
        ]}
      />
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">{t('ui.emailTemplates.categories.title')}</h1>
        <Button size="sm" onClick={openCreate}>
          <Plus size={14} className="mr-1.5" />
          {t('ui.emailTemplates.categories.newCategory')}
        </Button>
      </div>

      {isLoading ? (
        <p className="text-muted-foreground text-sm">{t('ui.emailTemplates.categories.loading')}</p>
      ) : categories.length === 0 ? (
        <p className="text-muted-foreground text-sm">{t('ui.emailTemplates.categories.empty')}</p>
      ) : (
        <div className="divide-y border rounded-lg overflow-hidden bg-card">
          {categories.map((cat) => (
            <div key={cat.id} className="flex items-center justify-between px-4 py-3 hover:bg-muted/50 transition-colors">
              <div>
                <p className="font-medium text-sm">{cat.name}</p>
                {cat.description && (
                  <p className="text-xs text-muted-foreground mt-0.5">{cat.description}</p>
                )}
                {cat.isSystem && (
                  <span className="text-xs text-amber-600 font-medium">
                    {t('ui.emailTemplates.categories.systemBadge')}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <Button size="icon" variant="ghost" onClick={() => openEdit(cat)} title={t('ui.common.edit')}>
                  <Pencil size={14} />
                </Button>
                {!cat.isSystem && (
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => setDeleteTarget(cat)}
                    title={t('ui.common.delete')}
                    className="text-red-500 hover:text-red-700"
                  >
                    <Trash2 size={14} />
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <CategoryFormModal open={modalOpen} onClose={handleClose} category={editing} />

      <ConfirmDialog
        open={!!deleteTarget}
        title={t('ui.emailTemplates.categories.deleteTitle')}
        description={t('ui.emailTemplates.categories.deleteDesc', { name: deleteTarget?.name ?? '' })}
        confirmLabel={t('ui.common.delete')}
        destructive
        loading={deleteMutation.isPending}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
