import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Input } from '@shared/ui/input';
import { Button } from '@shared/ui/button';
import { useSettings, useUpdateSetting } from '@entities/settings/settings.api';
import type { Setting } from '@entities/settings/settings.types';
import { LogoUpload } from './LogoUpload';

function getVal(settings: Setting[], key: string, fallback: string): string {
  const s = settings.find((x) => x.key === key);
  return s != null ? String(s.value ?? fallback) : fallback;
}

function getBool(settings: Setting[], key: string, fallback: boolean): boolean {
  const s = settings.find((x) => x.key === key);
  if (s == null) return fallback;
  return s.value === true || s.value === 'true';
}

export function SystemSettingsForm() {
  const { data: settings = [], isLoading } = useSettings();
  const updateSetting = useUpdateSetting();
  const { t } = useTranslation();

  const buildDefaults = useCallback(
    () => ({
      siteName: getVal(settings, 'app.name', 'MyApp'),
      logoUrl: getVal(settings, 'app_logo_url', ''),
      maintenanceMode: getBool(settings, 'system.maintenance_mode', false),
      maintenanceMessage: getVal(settings, 'system.maintenance_message', ''),
      metaTitle: getVal(settings, 'seo.meta_title', 'MyApp'),
      metaDescription: getVal(settings, 'seo.meta_description', ''),
      metaKeywords: getVal(settings, 'seo.meta_keywords', ''),
      faviconUrl: getVal(settings, 'seo.favicon_url', ''),
    }),
    [settings],
  );

  const [values, setValues] = useState(buildDefaults);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isLoading && settings.length > 0) {
      setValues(buildDefaults());
    }
  }, [isLoading, settings, buildDefaults]);

  const handleDiscard = () => setValues(buildDefaults());

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await Promise.all([
        updateSetting.mutateAsync({ key: 'app.name', value: values.siteName }),
        updateSetting.mutateAsync({ key: 'system.maintenance_mode', value: values.maintenanceMode }),
        updateSetting.mutateAsync({ key: 'system.maintenance_message', value: values.maintenanceMessage }),
        updateSetting.mutateAsync({ key: 'seo.meta_title', value: values.metaTitle }),
        updateSetting.mutateAsync({ key: 'seo.meta_description', value: values.metaDescription }),
        updateSetting.mutateAsync({ key: 'seo.meta_keywords', value: values.metaKeywords }),
      ]);
      toast.success(t('ui.settings.saveSuccess'));
    } catch {
      toast.error(t('ui.settings.saveFailed'));
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center py-8">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="rounded-lg border bg-card p-6 space-y-8">
      <div>
        <h2 className="text-xl font-semibold">{t('ui.settings.generalConfigTitle')}</h2>
        <p className="text-sm text-muted-foreground mt-1">
          {t('ui.settings.generalConfigDesc')}
        </p>
      </div>

      <div className="space-y-6">
        <div className="space-y-2">
          <label className="text-sm font-medium">{t('ui.settings.siteName')}</label>
          <Input
            value={values.siteName}
            onChange={(e) => setValues((v) => ({ ...v, siteName: e.target.value }))}
            className="max-w-md"
          />
          <p className="text-sm text-muted-foreground">
            {t('ui.settings.siteNameDesc')}
          </p>
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium">{t('ui.settings.brandLogo')}</label>
          <LogoUpload
            currentUrl={values.logoUrl || undefined}
            onUploaded={(meta) => {
              const url = meta.publicUrl ?? '';
              updateSetting.mutate({ key: 'app_logo_url', value: url });
              setValues((v) => ({ ...v, logoUrl: url }));
            }}
            onRemove={() => {
              updateSetting.mutate({ key: 'app_logo_url', value: '' });
              setValues((v) => ({ ...v, logoUrl: '' }));
            }}
          />
        </div>

        <hr className="border-border" />

        {/* SEO Configuration Section */}
        <div>
          <h3 className="text-lg font-medium">{t('ui.settings.seoConfigTitle')}</h3>
          <p className="text-sm text-muted-foreground mt-1">
            {t('ui.settings.seoConfigDesc')}
          </p>
        </div>

        <div className="space-y-6">
          <div className="space-y-2">
            <label className="text-sm font-medium">{t('ui.settings.metaTitle')}</label>
            <Input
              value={values.metaTitle}
              onChange={(e) => setValues((v) => ({ ...v, metaTitle: e.target.value }))}
              className="max-w-md"
            />
            <p className="text-sm text-muted-foreground">{t('ui.settings.metaTitleDesc')}</p>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">{t('ui.settings.metaDescription')}</label>
            <Input
              value={values.metaDescription}
              onChange={(e) => setValues((v) => ({ ...v, metaDescription: e.target.value }))}
              className="max-w-md"
            />
            <p className="text-sm text-muted-foreground">{t('ui.settings.metaDescriptionDesc')}</p>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">{t('ui.settings.metaKeywords')}</label>
            <Input
              value={values.metaKeywords}
              onChange={(e) => setValues((v) => ({ ...v, metaKeywords: e.target.value }))}
              className="max-w-md"
            />
            <p className="text-sm text-muted-foreground">{t('ui.settings.metaKeywordsDesc')}</p>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">{t('ui.settings.favicon')}</label>
            <LogoUpload
              currentUrl={values.faviconUrl || undefined}
              onUploaded={(meta) => {
                const url = meta.publicUrl ?? '';
                updateSetting.mutate({ key: 'seo.favicon_url', value: url });
                setValues((v) => ({ ...v, faviconUrl: url }));
              }}
              onRemove={() => {
                updateSetting.mutate({ key: 'seo.favicon_url', value: '' });
                setValues((v) => ({ ...v, faviconUrl: '' }));
              }}
            />
          </div>
        </div>

        <hr className="border-border" />

        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <label className="text-sm font-medium">{t('ui.settings.maintenanceMode')}</label>
              <p className="text-sm text-muted-foreground">
                {t('ui.settings.maintenanceModeDesc')}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={values.maintenanceMode}
              onClick={() => setValues((v) => ({ ...v, maintenanceMode: !v.maintenanceMode }))}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                values.maintenanceMode ? 'bg-primary' : 'bg-input'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                  values.maintenanceMode ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {values.maintenanceMode && (
            <div className="space-y-2 mt-4">
              <label className="text-sm font-medium">Nội dung thông báo bảo trì</label>
              <Input
                value={values.maintenanceMessage}
                onChange={(e) => setValues((v) => ({ ...v, maintenanceMessage: e.target.value }))}
                className="max-w-md"
                placeholder="Hệ thống đang được bảo trì..."
              />
              <p className="text-sm text-muted-foreground">Thông báo sẽ được hiển thị với người dùng khi hệ thống bật chế độ bảo trì.</p>
            </div>
          )}
        </div>
      </div>

      {/* Footer */}
      <div className="flex justify-end gap-3 pt-2">
        <Button variant="outline" type="button" onClick={handleDiscard} disabled={isSaving}>
          {t('ui.settings.discardChanges')}
        </Button>
        <Button type="button" onClick={handleSave} loading={isSaving}>
          {t('ui.settings.saveConfiguration')}
        </Button>
      </div>
    </div>
  );
}
