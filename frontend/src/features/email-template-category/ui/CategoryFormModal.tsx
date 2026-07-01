import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Dialog, DialogContent } from '@shared/ui/dialog';
import { Button } from '@shared/ui/button';
import { Input } from '@shared/ui/input';
import { Label } from '@shared/ui/label';
import { useCreateCategory, useUpdateCategory } from '../model/use-email-template-categories';
import type { EmailTemplateCategory } from '@entities/email-template/types';

interface Props {
  open: boolean;
  onClose: () => void;
  category?: EmailTemplateCategory | null;
}

interface FormValues {
  name: string;
  description: string;
}

export function CategoryFormModal({ open, onClose, category }: Props) {
  const { t } = useTranslation();
  const createMutation = useCreateCategory();
  const updateMutation = useUpdateCategory();
  const isEdit = !!category;

  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<FormValues>({
    defaultValues: { name: '', description: '' },
  });

  useEffect(() => {
    if (open) {
      reset({ name: category?.name ?? '', description: category?.description ?? '' });
    }
  }, [open, category, reset]);

  const onSubmit = async (values: FormValues) => {
    const dto = { name: values.name.trim(), description: values.description.trim() || null };
    if (isEdit && category) {
      await updateMutation.mutateAsync({ id: category.id, dto });
    } else {
      await createMutation.mutateAsync(dto);
    }
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent>
        <h2 className="text-lg font-semibold mb-4">
          {isEdit
            ? t('ui.emailTemplates.categories.form.editTitle')
            : t('ui.emailTemplates.categories.form.newTitle')}
        </h2>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <Label htmlFor="cat-name">{t('ui.emailTemplates.categories.form.nameLabel')} *</Label>
            <Input
              id="cat-name"
              {...register('name', {
                required: t('ui.emailTemplates.categories.form.nameLabel') + ' is required',
                minLength: { value: 2, message: 'Min 2 chars' },
              })}
              placeholder={t('ui.emailTemplates.categories.form.namePlaceholder')}
            />
            {errors.name && <p className="text-red-500 text-xs mt-1">{errors.name.message}</p>}
          </div>
          <div>
            <Label htmlFor="cat-desc">{t('ui.emailTemplates.categories.form.descLabel')}</Label>
            <Input
              id="cat-desc"
              {...register('description')}
              placeholder={t('ui.emailTemplates.categories.form.descPlaceholder')}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose}>
              {t('ui.emailTemplates.categories.form.cancel')}
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting
                ? t('ui.emailTemplates.categories.form.saving')
                : isEdit
                  ? t('ui.emailTemplates.categories.form.update')
                  : t('ui.emailTemplates.categories.form.create')}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
