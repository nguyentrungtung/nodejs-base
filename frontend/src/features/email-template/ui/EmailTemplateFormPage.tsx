import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useForm, Controller } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button } from '@shared/ui/button';
import { Input } from '@shared/ui/input';
import { Label } from '@shared/ui/label';
import { Tabs, TabsList, TabsTrigger } from '@shared/ui/tabs';
import { BreadcrumbNav } from '@shared/ui/BreadcrumbNav';
import { useEmailTemplateCategories } from '@features/email-template-category/model/use-email-template-categories';
import {
  useEmailTemplate,
  useCreateEmailTemplate,
  useUpdateEmailTemplate,
} from '../model/use-email-templates';
import { SimpleHtmlEditor } from './SimpleHtmlEditor';
import { LayoutSelector } from './LayoutSelector';
import { EmailTemplatePreviewPanel } from './EmailTemplatePreviewPanel';

interface FormValues {
  name: string;
  categoryId: string;
  subject: string;
  bodyHtml: string;
  layoutType: 'full' | 'container';
}

export function EmailTemplateFormPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const isEdit = !!id;
  const [activeTab, setActiveTab] = useState<'edit' | 'preview'>('edit');

  const { data: categories = [] } = useEmailTemplateCategories();
  const { data: template, isLoading: loadingTemplate } = useEmailTemplate(id ?? '');
  const createMutation = useCreateEmailTemplate();
  const updateMutation = useUpdateEmailTemplate();

  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    defaultValues: { name: '', categoryId: '', subject: '', bodyHtml: '', layoutType: 'container' },
  });

  useEffect(() => {
    if (template) {
      reset({
        name: template.name,
        categoryId: template.categoryId,
        subject: template.subject,
        bodyHtml: template.bodyHtml,
        layoutType: template.layoutType,
      });
    }
  }, [template, reset]);

  const onSubmit = async (values: FormValues) => {
    if (isEdit && id) {
      await updateMutation.mutateAsync({ id, dto: values });
    } else {
      await createMutation.mutateAsync(values);
    }
    navigate('/email-templates');
  };

  if (isEdit && loadingTemplate) {
    return <div className="p-6 text-sm text-muted-foreground">{t('ui.emailTemplates.loading')}</div>;
  }

  return (
    <div className="p-6 max-w-3xl mx-auto">
      <div className="mb-6">
        <BreadcrumbNav items={[
          { label: t('ui.emailTemplates.breadcrumb.list'), href: '/email-templates' },
          { label: isEdit ? (template?.name ?? t('ui.emailTemplates.breadcrumb.editTemplate')) : t('ui.emailTemplates.breadcrumb.newTemplate') },
        ]} />
        <h1 className="text-2xl font-bold mt-3">
          {isEdit ? t('ui.emailTemplates.form.editTitle') : t('ui.emailTemplates.form.newTitle')}
        </h1>
      </div>

      {isEdit && template && (
        <div className="mb-5">
          <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 'edit' | 'preview')}>
            <TabsList>
              <TabsTrigger value="edit">{t('ui.emailTemplates.form.tabEdit')}</TabsTrigger>
              <TabsTrigger value="preview">{t('ui.emailTemplates.form.tabPreview')}</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
      )}

      {activeTab === 'preview' && template ? (
        <div>
          <p className="text-xs text-amber-600 mb-4">{t('ui.emailTemplates.form.previewNote')}</p>
          <EmailTemplatePreviewPanel template={template} />
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
          {/* Name */}
          <div>
            <Label htmlFor="tpl-name">{t('ui.emailTemplates.form.nameLabel')} *</Label>
            <Input
              id="tpl-name"
              {...register('name', { required: t('ui.emailTemplates.form.nameLabel') + ' is required' })}
              placeholder={t('ui.emailTemplates.form.namePlaceholder')}
            />
            {errors.name && <p className="text-red-500 text-xs mt-1">{errors.name.message}</p>}
          </div>

          {/* Category */}
          <div>
            <Label htmlFor="tpl-category">{t('ui.emailTemplates.form.categoryLabel')} *</Label>
            <select
              id="tpl-category"
              {...register('categoryId', { required: t('ui.emailTemplates.form.categoryLabel') + ' is required' })}
              className="w-full border rounded-md px-3 py-2 text-sm bg-background mt-1"
            >
              <option value="">{t('ui.emailTemplates.form.categoryPlaceholder')}</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>{cat.name}</option>
              ))}
            </select>
            {errors.categoryId && <p className="text-red-500 text-xs mt-1">{errors.categoryId.message}</p>}
          </div>

          {/* Subject */}
          <div>
            <Label htmlFor="tpl-subject">{t('ui.emailTemplates.form.subjectLabel')} *</Label>
            <Input
              id="tpl-subject"
              {...register('subject', { required: t('ui.emailTemplates.form.subjectLabel') + ' is required' })}
              placeholder={t('ui.emailTemplates.form.subjectPlaceholder')}
            />
            {errors.subject && <p className="text-red-500 text-xs mt-1">{errors.subject.message}</p>}
          </div>

          {/* Layout */}
          <div>
            <Label>{t('ui.emailTemplates.form.layoutLabel')}</Label>
            <div className="mt-2">
              <Controller
                name="layoutType"
                control={control}
                render={({ field }) => (
                  <LayoutSelector value={field.value} onChange={field.onChange} />
                )}
              />
            </div>
          </div>

          {/* Body */}
          <div>
            <Label htmlFor="tpl-body">{t('ui.emailTemplates.form.bodyLabel')} *</Label>
            <p className="text-xs text-muted-foreground mb-2">{t('ui.emailTemplates.form.bodyHint')}</p>
            <Controller
              name="bodyHtml"
              control={control}
              rules={{ required: t('ui.emailTemplates.form.bodyLabel') + ' is required' }}
              render={({ field }) => (
                <SimpleHtmlEditor value={field.value} onChange={field.onChange} />
              )}
            />
            {errors.bodyHtml && <p className="text-red-500 text-xs mt-1">{errors.bodyHtml.message}</p>}
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="outline" onClick={() => navigate('/email-templates')}>
              {t('ui.emailTemplates.form.cancel')}
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting
                ? t('ui.emailTemplates.form.saving')
                : isEdit
                  ? t('ui.emailTemplates.form.update')
                  : t('ui.emailTemplates.form.create')}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
