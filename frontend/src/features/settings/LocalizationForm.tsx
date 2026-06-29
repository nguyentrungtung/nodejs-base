import { useState, useCallback, useEffect } from 'react';
import { toast } from 'sonner';
import { Input } from '@shared/ui/input';
import { Button } from '@shared/ui/button';
import { useSettings, useUpdateSetting } from '@entities/settings/settings.api';
import type { Setting } from '@entities/settings/settings.types';
import { useTranslation } from 'react-i18next';

const LANGUAGE_OPTIONS = [
  { value: 'en', label: 'English (Tiếng Anh)' },
  { value: 'vi', label: 'Vietnamese (Tiếng Việt)' },
  { value: 'fr', label: 'French (Tiếng Pháp)' },
];

const DATE_FORMAT_OPTIONS = [
  { value: 'DD/MM/YYYY', label: 'DD/MM/YYYY' },
  { value: 'MM/DD/YYYY', label: 'MM/DD/YYYY' },
  { value: 'YYYY-MM-DD', label: 'YYYY-MM-DD' },
];

const CURRENCY_OPTIONS = [
  { value: 'USD', label: 'USD - US Dollar' },
  { value: 'VND', label: 'VND - Vietnamese Dong' },
  { value: 'EUR', label: 'EUR - Euro' },
];

function getVal(settings: Setting[], key: string, fallback: string): string {
  const s = settings.find((x) => x.key === key);
  return s != null ? String(s.value ?? fallback) : fallback;
}

function getBool(settings: Setting[], key: string, fallback: boolean): boolean {
  const s = settings.find((x) => x.key === key);
  if (s == null) return fallback;
  return s.value === true || s.value === 'true';
}

export function LocalizationForm() {
  const { data: settings = [], isLoading } = useSettings('localization');
  const updateSetting = useUpdateSetting();
  const { i18n } = useTranslation();

  const buildDefaults = useCallback(
    () => ({
      language: getVal(settings, 'localization.default_language', 'en'),
      timezone: getVal(settings, 'localization.timezone', 'Asia/Ho_Chi_Minh'),
      dateFormat: getVal(settings, 'localization.date_format', 'DD/MM/YYYY'),
      currency: getVal(settings, 'localization.currency', 'USD'),
      langVi: getBool(settings, 'localization.lang_vi', true),
      langFr: getBool(settings, 'localization.lang_fr', false),
    }),
    [settings],
  );

  const [values, setValues] = useState(buildDefaults);
  const [isSaving, setIsSaving] = useState(false);
  const [debounceTimers, setDebounceTimers] = useState<Record<string, ReturnType<typeof setTimeout>>>({});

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
        updateSetting.mutateAsync({ key: 'localization.default_language', value: values.language }),
        updateSetting.mutateAsync({ key: 'localization.timezone', value: values.timezone }),
        updateSetting.mutateAsync({ key: 'localization.date_format', value: values.dateFormat }),
        updateSetting.mutateAsync({ key: 'localization.currency', value: values.currency }),
      ]);
      await i18n.changeLanguage(values.language);
      toast.success('Lưu cài đặt ngôn ngữ thành công');
    } catch {
      toast.error('Lưu thất bại, vui lòng thử lại');
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggle = (key: 'langVi' | 'langFr', dbKey: string, checked: boolean) => {
    setValues((v) => ({ ...v, [key]: checked }));
    clearTimeout(debounceTimers[dbKey]);
    const timer = setTimeout(() => {
      updateSetting.mutate({ key: dbKey, value: checked });
    }, 500);
    setDebounceTimers((t) => ({ ...t, [dbKey]: timer }));
  };

  const selectClass =
    'flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

  if (isLoading) {
    return (
      <div className="flex justify-center py-8">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="rounded-lg border bg-card p-6 space-y-6">
      <div>
        <h2 className="text-xl font-semibold">Localization Settings (Cài đặt bản địa hóa)</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Configure regional preferences and language support for the platform.
        </p>
      </div>

      {/* Row 1: Language + Timezone */}
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <label className="text-sm font-medium">Default Language (Ngôn ngữ mặc định)</label>
          <select
            value={values.language}
            onChange={(e) => setValues((v) => ({ ...v, language: e.target.value }))}
            className={selectClass}
          >
            {LANGUAGE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium">Timezone (Múi giờ)</label>
          <select
            value={values.timezone}
            onChange={(e) => setValues((v) => ({ ...v, timezone: e.target.value }))}
            className={selectClass}
          >
            {((Intl as any).supportedValuesOf('timeZone') as string[]).map((tz) => (
              <option key={tz} value={tz}>{tz}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Row 2: Date Format + Currency */}
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <label className="text-sm font-medium">Date Format (Định dạng ngày)</label>
          <select
            value={values.dateFormat}
            onChange={(e) => setValues((v) => ({ ...v, dateFormat: e.target.value }))}
            className={selectClass}
          >
            {DATE_FORMAT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium">Currency (Tiền tệ)</label>
          <select
            value={values.currency}
            onChange={(e) => setValues((v) => ({ ...v, currency: e.target.value }))}
            className={selectClass}
          >
            {CURRENCY_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </div>
      </div>

      <hr className="border-border" />

      {/* Multi-language Support */}
      <div className="space-y-4">
        <p className="text-sm font-medium">Multi-language Support (Hỗ trợ đa ngôn ngữ)</p>

        <div className="flex items-center justify-between py-1">
          <span className="text-sm">Enable Vietnamese</span>
          <button
            type="button"
            role="switch"
            aria-checked={values.langVi}
            onClick={() => handleToggle('langVi', 'localization.lang_vi', !values.langVi)}
            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              values.langVi ? 'bg-primary' : 'bg-input'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                values.langVi ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        <div className="flex items-center justify-between py-1">
          <span className="text-sm">Enable French</span>
          <button
            type="button"
            role="switch"
            aria-checked={values.langFr}
            onClick={() => handleToggle('langFr', 'localization.lang_fr', !values.langFr)}
            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              values.langFr ? 'bg-primary' : 'bg-input'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                values.langFr ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>
      </div>

      {/* Footer */}
      <div className="flex justify-end gap-3 pt-2">
        <Button variant="outline" type="button" onClick={handleDiscard} disabled={isSaving}>
          Discard Changes
        </Button>
        <Button type="button" onClick={handleSave} loading={isSaving}>
          Save Localization
        </Button>
      </div>
    </div>
  );
}
