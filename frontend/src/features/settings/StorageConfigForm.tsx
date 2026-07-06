import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { Eye, EyeOff, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { Input } from '@shared/ui/input';
import { Button } from '@shared/ui/button';
import { useSettings, useUpdateSetting, useTestStorageConnection } from '@entities/settings/settings.api';
import { useStorageStats } from '@entities/file/file.api';
import type { Setting, StorageProvider } from '@entities/settings/settings.types';

const PROVIDERS: { value: StorageProvider; labelKey: string; descKey: string }[] = [
  { value: 'local', labelKey: 'ui.settings.storageLocal', descKey: 'ui.settings.storageLocalDesc' },
  { value: 'minio', labelKey: 'ui.settings.storageMinio', descKey: 'ui.settings.storageMinioDesc' },
  { value: 's3', labelKey: 'ui.settings.storageS3', descKey: 'ui.settings.storageS3Desc' },
  { value: 'gcs', labelKey: 'ui.settings.storageGcs', descKey: 'ui.settings.storageGcsDesc' },
];

const storageConfigSchema = z.object({
  provider: z.enum(['local', 's3', 'minio', 'gcs']),
  region: z.string().optional(),
  endpoint: z.string().optional(),
  bucket: z.string().optional(),
  accessKey: z.string().optional(),
  secretKey: z.string().optional(),
  gcsBucket: z.string().optional(),
  gcsProjectId: z.string().optional(),
  gcsKeyPath: z.string().optional(),
});

type StorageConfigFormValues = z.infer<typeof storageConfigSchema>;

const KEY_MAP: Record<keyof StorageConfigFormValues, string> = {
  provider: 'storage.provider',
  region: 'storage.region',
  endpoint: 'storage.endpoint',
  bucket: 'storage.bucket',
  accessKey: 'storage.access_key',
  secretKey: 'storage.secret_key',
  gcsBucket: 'storage.gcs_bucket',
  gcsProjectId: 'storage.gcs_project_id',
  gcsKeyPath: 'storage.gcs_key_path',
};

function getVal(settings: Setting[], key: string): string {
  const s = settings.find((x) => x.key === key);
  return s ? String(s.value ?? '') : '';
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function StorageConfigForm() {
  const { data: settings = [], isLoading } = useSettings('storage');
  const updateSetting = useUpdateSetting();
  const testConnection = useTestStorageConnection();
  const { data: stats } = useStorageStats();
  const [showSecret, setShowSecret] = useState(false);
  const { t } = useTranslation();

  const defaultValues: StorageConfigFormValues = {
    provider: (getVal(settings, 'storage.provider') as StorageProvider) || 'local',
    region: getVal(settings, 'storage.region') || 'us-east-1',
    endpoint: getVal(settings, 'storage.endpoint'),
    bucket: getVal(settings, 'storage.bucket'),
    accessKey: getVal(settings, 'storage.access_key'),
    secretKey: getVal(settings, 'storage.secret_key'),
    gcsBucket: getVal(settings, 'storage.gcs_bucket'),
    gcsProjectId: getVal(settings, 'storage.gcs_project_id'),
    gcsKeyPath: getVal(settings, 'storage.gcs_key_path'),
  };

  const {
    register,
    handleSubmit,
    watch,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<StorageConfigFormValues>({
    resolver: zodResolver(storageConfigSchema),
    values: defaultValues,
  });

  const provider = watch('provider');
  const needsRemote = provider === 's3' || provider === 'minio' || provider === 'gcs';
  const needsEndpoint = provider === 'minio';
  const isGcs = provider === 'gcs';

  const handleTest = async () => {
    const values = getValues();
    const result = await testConnection.mutateAsync(values);
    if (result.connected) {
      toast.success('Kết nối thành công', {
        description: result.latencyMs != null ? `Latency: ${result.latencyMs}ms` : undefined,
      });
    } else {
      toast.error('Kết nối thất bại', { description: result.error });
    }
  };

  const onSubmit = async (values: StorageConfigFormValues) => {
    const keys = Object.keys(values) as (keyof StorageConfigFormValues)[];
    try {
      await Promise.all(
        keys.map((field) =>
          updateSetting.mutateAsync({ key: KEY_MAP[field], value: values[field] ?? '' })
        )
      );
      toast.success('Đã lưu cấu hình lưu trữ');
    } catch {
      toast.error('Lưu thất bại');
    }
  };

  if (isLoading) {
    return <div className="space-y-4">{Array.from({ length: 5 }).map((_, i) => <div key={i} className="h-10 bg-gray-100 animate-pulse rounded" />)}</div>;
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6 max-w-2xl">
      <div className="rounded-lg border p-6 space-y-5">
        <div>
          <h3 className="text-sm font-semibold mb-3">{t('ui.settings.storageProvider')}</h3>
          <div className="grid grid-cols-2 gap-3">
            {PROVIDERS.map((p) => {
              const isSelected = provider === p.value;
              return (
                <label
                  key={p.value}
                  className={`flex flex-col gap-0.5 rounded-lg border-2 p-3 cursor-pointer transition-colors ${
                    isSelected ? 'border-primary bg-primary/5' : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <input
                    type="radio"
                    value={p.value}
                    {...register('provider')}
                    className="sr-only"
                  />
                  <span className="text-sm font-medium">{t(p.labelKey)}</span>
                  <span className="text-xs text-muted-foreground">{t(p.descKey)}</span>
                </label>
              );
            })}
          </div>
        </div>

        {needsRemote && (
          <>
            <div className="border-t pt-5 space-y-4">
              <h3 className="text-sm font-semibold">Cấu hình kết nối</h3>

              {needsEndpoint && (
                <div className="space-y-1">
                  <label className="text-sm font-medium">Endpoint URL</label>
                  <Input
                    {...register('endpoint')}
                    placeholder="http://localhost:9000"
                    className={errors.endpoint ? 'border-red-500' : ''}
                  />
                  <p className="text-xs text-muted-foreground">URL của MinIO server (bao gồm protocol và port)</p>
                </div>
              )}

              {isGcs ? (
                <>
                  <div className="space-y-1">
                    <label className="text-sm font-medium">GCS Bucket Name</label>
                    <Input
                      {...register('gcsBucket')}
                      placeholder="my-gcs-bucket"
                      className={errors.gcsBucket ? 'border-red-500' : ''}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-sm font-medium">Project ID</label>
                      <Input
                        {...register('gcsProjectId')}
                        placeholder="my-gcp-project"
                        className={errors.gcsProjectId ? 'border-red-500' : ''}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-sm font-medium">Key File Path</label>
                      <Input
                        {...register('gcsKeyPath')}
                        placeholder="/path/to/service-account.json"
                        className={errors.gcsKeyPath ? 'border-red-500' : ''}
                      />
                      <p className="text-xs text-muted-foreground">Đường dẫn đến file JSON của service account</p>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-sm font-medium">Bucket Name</label>
                      <Input
                        {...register('bucket')}
                        placeholder="my-bucket"
                        className={errors.bucket ? 'border-red-500' : ''}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-sm font-medium">Region</label>
                      <Input
                        {...register('region')}
                        placeholder="us-east-1"
                        className={errors.region ? 'border-red-500' : ''}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-sm font-medium">Access Key</label>
                      <Input
                        {...register('accessKey')}
                        placeholder="AKIAIOSFODNN7EXAMPLE"
                        className={errors.accessKey ? 'border-red-500' : ''}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-sm font-medium">Secret Key</label>
                      <div className="relative">
                        <Input
                          {...register('secretKey')}
                          type={showSecret ? 'text' : 'password'}
                          placeholder="wJalrXUtnFEMI/K7MDENG..."
                          className={errors.secretKey ? 'border-red-500 pr-10' : 'pr-10'}
                        />
                        <button
                          type="button"
                          onClick={() => setShowSecret((v) => !v)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                        >
                          {showSecret ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          </>
        )}

        {provider === 'local' && (
          <div className="rounded-md bg-blue-50 border border-blue-200 p-3 text-sm text-blue-700">
            {t('ui.settings.storageLocalInfo')}
          </div>
        )}
      </div>

      {stats && (
        <div className="rounded-lg border p-4 space-y-3">
          <h3 className="text-sm font-semibold">Thống kê lưu trữ</h3>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <p className="text-muted-foreground text-xs">Tổng số file</p>
              <p className="font-medium">{stats.totalFiles.toLocaleString()}</p>
            </div>
            <div>
              <p className="text-muted-foreground text-xs">Dung lượng sử dụng</p>
              <p className="font-medium">{formatBytes(stats.totalBytes)}</p>
            </div>
          </div>
          {stats.byProvider.length > 0 && (
            <div>
              <p className="text-xs text-muted-foreground mb-1">Theo provider</p>
              <div className="flex flex-wrap gap-2">
                {stats.byProvider.map((p) => (
                  <span key={p.provider} className="text-xs bg-muted px-2 py-1 rounded">
                    {p.provider}: {p.count} file ({formatBytes(p.bytes)})
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <div className="flex items-center gap-3">
        {needsRemote && (
          <Button
            type="button"
            variant="outline"
            onClick={handleTest}
            disabled={testConnection.isPending}
          >
            <RefreshCw size={14} className={`mr-2 ${testConnection.isPending ? 'animate-spin' : ''}`} />
            Test Connection
          </Button>
        )}
        <Button type="submit" disabled={isSubmitting}>
          {t('ui.common.saveChanges')}
        </Button>
      </div>
    </form>
  );
}
