import { useState, useEffect, useCallback } from 'react';
import { toast } from 'sonner';
import { AlertTriangle } from 'lucide-react';
import { Input } from '@shared/ui/input';
import { Button } from '@shared/ui/button';
import { useSettings, useUpdateSetting } from '@entities/settings/settings.api';
import type { Setting } from '@entities/settings/settings.types';

function getBool(settings: Setting[], key: string, fallback: boolean): boolean {
  const s = settings.find((x) => x.key === key);
  if (s == null) return fallback;
  return s.value === true || s.value === 'true';
}

function getVal(settings: Setting[], key: string, fallback: string): string {
  const s = settings.find((x) => x.key === key);
  return s != null ? String(s.value ?? fallback) : fallback;
}

export function MaintenanceForm() {
  const { data: settings = [], isLoading } = useSettings();
  const updateSetting = useUpdateSetting();

  const buildDefaults = useCallback(
    () => ({
      maintenanceMode: getBool(settings, 'system.maintenance_mode', false),
      maintenanceMessage: getVal(
        settings,
        'system.maintenance_message',
        'Hệ thống đang được bảo trì. Vui lòng quay lại sau.',
      ),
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
        updateSetting.mutateAsync({ key: 'system.maintenance_mode', value: values.maintenanceMode }),
        updateSetting.mutateAsync({ key: 'system.maintenance_message', value: values.maintenanceMessage }),
      ]);
      toast.success('Đã lưu cài đặt bảo trì');
    } catch {
      toast.error('Lưu thất bại, vui lòng thử lại');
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
    <div className="rounded-lg border bg-card p-6 space-y-6">
      <div>
        <h2 className="text-xl font-semibold">Chế độ bảo trì</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Bật chế độ bảo trì để tạm thời chặn người dùng truy cập hệ thống trong khi nâng cấp.
        </p>
      </div>

      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <label className="text-sm font-medium">Bật chế độ bảo trì</label>
            <p className="text-sm text-muted-foreground">
              Khi bật, tất cả người dùng không có quyền bypass sẽ bị chuyển đến trang thông báo bảo trì.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={values.maintenanceMode}
            onClick={() => setValues((v) => ({ ...v, maintenanceMode: !v.maintenanceMode }))}
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              values.maintenanceMode ? 'bg-destructive' : 'bg-input'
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
          <div className="rounded-md border border-destructive/50 bg-destructive/10 p-4 flex gap-3">
            <AlertTriangle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
            <div className="text-sm text-destructive">
              <p className="font-medium">Cảnh báo: Chế độ bảo trì đang được bật</p>
              <p className="mt-1">
                Toàn bộ người dùng (trừ tài khoản có quyền bypass) sẽ bị chặn ngay khi bạn lưu cài đặt này.
                Chỉ Super Admin có quyền <code className="font-mono text-xs">maintenance.bypass</code> mới tiếp tục truy cập được.
              </p>
            </div>
          </div>
        )}

        <div className="space-y-2">
          <label className="text-sm font-medium">Thông báo bảo trì</label>
          <Input
            value={values.maintenanceMessage}
            onChange={(e) => setValues((v) => ({ ...v, maintenanceMessage: e.target.value }))}
            placeholder="Hệ thống đang được bảo trì. Vui lòng quay lại sau."
            className="max-w-lg"
          />
          <p className="text-sm text-muted-foreground">
            Thông báo này sẽ được hiển thị cho người dùng trên trang bảo trì. Để trống để dùng thông báo mặc định.
          </p>
        </div>
      </div>

      <div className="flex justify-end gap-3 pt-2">
        <Button variant="outline" type="button" onClick={handleDiscard} disabled={isSaving}>
          Hủy thay đổi
        </Button>
        <Button
          type="button"
          onClick={handleSave}
          loading={isSaving}
          variant={values.maintenanceMode ? 'destructive' : 'default'}
        >
          {values.maintenanceMode ? 'Bật bảo trì & Lưu' : 'Lưu cài đặt'}
        </Button>
      </div>
    </div>
  );
}
