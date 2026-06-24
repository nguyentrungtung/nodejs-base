import { useState, useEffect } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Eye, EyeOff, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { Input } from '@shared/ui/input';
import { Button } from '@shared/ui/button';
import { useSettings, useUpdateSetting, useTestEmailConnection } from '@entities/settings/settings.api';
import type { Setting } from '@entities/settings/settings.types';

const emailConfigSchema = z.object({
  protocol: z.enum(['smtp', 'api']).default('smtp'),
  provider: z.enum(['smtp', 'sendgrid', 'mailgun', 'ses', 'gmail']).default('smtp'),
  smtpHost: z.string().optional(),
  smtpPort: z.coerce.number().int().min(1).max(65535).optional(),
  smtpSecurity: z.enum(['tls', 'ssl', 'none']).optional(),
  smtpUsername: z.string().optional(),
  smtpPassword: z.string().optional(),
  fromAddress: z.string().email('Địa chỉ email không hợp lệ').optional().or(z.literal('')),
  apiKey: z.string().optional(),
  domain: z.string().optional(),
  region: z.string().optional(),
  accessKey: z.string().optional(),
  secretKey: z.string().optional(),
});

type EmailConfigFormValues = z.infer<typeof emailConfigSchema>;

const KEY_MAP: Record<keyof EmailConfigFormValues, string> = {
  protocol: 'email.protocol',
  provider: 'email.provider',
  smtpHost: 'smtp.host',
  smtpPort: 'smtp.port',
  smtpSecurity: 'smtp.security',
  smtpUsername: 'smtp.username',
  smtpPassword: 'smtp.password',
  fromAddress: 'smtp.from',
  apiKey: 'email.api_key',
  domain: 'email.domain',
  region: 'email.region',
  accessKey: 'email.access_key',
  secretKey: 'email.secret_key',
};

function getSettingValue(settings: Setting[], key: string): string {
  const s = settings.find((x) => x.key === key);
  return s ? String(s.value ?? '') : '';
}

export function EmailConfigForm() {
  const { data: settings = [], isLoading } = useSettings('smtp');
  const updateSetting = useUpdateSetting();
  const testConnection = useTestEmailConnection();
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    getValues,
    setValue,
    control,
    formState: { errors, isSubmitting },
    reset
  } = useForm<EmailConfigFormValues>({
    resolver: zodResolver(emailConfigSchema),
    defaultValues: {
      protocol: 'smtp',
      provider: 'smtp',
      smtpHost: '',
      smtpPort: 587,
      smtpSecurity: 'tls',
      smtpUsername: '',
      smtpPassword: '',
      fromAddress: '',
      apiKey: '',
      domain: '',
      region: '',
      accessKey: '',
      secretKey: '',
    }
  });

  useEffect(() => {
    if (settings.length > 0) {
      reset({
        protocol: (getSettingValue(settings, 'email.protocol') as EmailConfigFormValues['protocol']) || 'smtp',
        provider: (getSettingValue(settings, 'email.provider') as EmailConfigFormValues['provider']) || 'smtp',
        smtpHost: getSettingValue(settings, 'smtp.host'),
        smtpPort: Number(getSettingValue(settings, 'smtp.port')) || 587,
        smtpSecurity: (getSettingValue(settings, 'smtp.security') as EmailConfigFormValues['smtpSecurity']) || 'tls',
        smtpUsername: getSettingValue(settings, 'smtp.username'),
        smtpPassword: getSettingValue(settings, 'smtp.password'),
        fromAddress: getSettingValue(settings, 'smtp.from'),
        apiKey: getSettingValue(settings, 'email.api_key'),
        domain: getSettingValue(settings, 'email.domain'),
        region: getSettingValue(settings, 'email.region'),
        accessKey: getSettingValue(settings, 'email.access_key'),
        secretKey: getSettingValue(settings, 'email.secret_key'),
      });
    }
  }, [settings, reset]);

  const protocol = useWatch({ control, name: 'protocol' });
  const provider = useWatch({ control, name: 'provider' });

  // Handle provider preset
  const handleProviderChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newProvider = e.target.value as EmailConfigFormValues['provider'];
    setValue('provider', newProvider);
    
    if (protocol === 'smtp') {
      if (newProvider === 'gmail') {
        setValue('smtpHost', 'smtp.gmail.com');
        setValue('smtpPort', 465);
        setValue('smtpSecurity', 'ssl');
      } else if (newProvider === 'sendgrid') {
        setValue('smtpHost', 'smtp.sendgrid.net');
        setValue('smtpPort', 587);
        setValue('smtpSecurity', 'tls');
        setValue('smtpUsername', 'apikey');
      } else if (newProvider === 'mailgun') {
        setValue('smtpHost', 'smtp.mailgun.org');
        setValue('smtpPort', 587);
        setValue('smtpSecurity', 'tls');
      }
    }
  };

  const handleTest = async () => {
    const values = getValues();
    const result = await testConnection.mutateAsync({
      protocol: values.protocol,
      provider: values.provider,
      smtpHost: values.smtpHost,
      smtpPort: values.smtpPort,
      smtpSecurity: values.smtpSecurity,
      smtpUsername: values.smtpUsername,
      smtpPassword: values.smtpPassword,
      fromAddress: values.fromAddress,
      apiKey: values.apiKey,
      domain: values.domain,
      region: values.region,
      accessKey: values.accessKey,
      secretKey: values.secretKey,
    });
    if (result.connected) {
      toast.success('Kết nối thành công', {
        description: result.latencyMs != null ? `Latency: ${result.latencyMs}ms` : undefined,
      });
    } else {
      toast.error('Kết nối thất bại', { description: result.error });
    }
  };

  const onSubmit = async (values: EmailConfigFormValues) => {
    const entries = Object.entries(KEY_MAP) as [keyof EmailConfigFormValues, string][];
    await Promise.all(
      entries.map(([field, key]) => updateSetting.mutateAsync({ key, value: values[field] })),
    );
    toast.success('Lưu cấu hình email thành công');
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
        <h2 className="text-xl font-semibold">Email Configuration</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Quản lý cấu hình gửi Email của hệ thống. Hỗ trợ SMTP tiêu chuẩn hoặc HTTP API.
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="text-sm font-medium">Protocol (Giao thức)</label>
            <select
              {...register('protocol')}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="smtp">SMTP (Khuyên dùng)</option>
              <option value="api">HTTP API</option>
            </select>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">Email Provider</label>
            <select
              value={provider}
              onChange={handleProviderChange}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="smtp">Custom Provider</option>
              <option value="gmail">Gmail / Google Workspace</option>
              <option value="sendgrid">SendGrid</option>
              <option value="mailgun">Mailgun</option>
              {protocol === 'api' && <option value="ses">AWS SES</option>}
            </select>
          </div>
        </div>

        <hr className="border-border" />

        {protocol === 'smtp' && (
          <>
            <div className="space-y-2">
              <label className="text-sm font-medium">SMTP Server</label>
              <Input
                {...register('smtpHost')}
                placeholder="smtp.mailgun.org"
                className={errors.smtpHost ? 'border-destructive' : ''}
              />
              {errors.smtpHost && <p className="text-xs text-destructive">{errors.smtpHost.message}</p>}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Port</label>
                <select
                  {...register('smtpPort', { valueAsNumber: true })}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  onChange={(e) => {
                    const port = parseInt(e.target.value);
                    setValue('smtpPort', port);
                    if (port === 465) setValue('smtpSecurity', 'ssl');
                    if (port === 587) setValue('smtpSecurity', 'tls');
                  }}
                >
                  <option value={25}>25 (Insecure)</option>
                  <option value={465}>465 (SSL)</option>
                  <option value={587}>587 (TLS)</option>
                  <option value={2525}>2525</option>
                </select>
                {errors.smtpPort && <p className="text-xs text-destructive">{errors.smtpPort.message}</p>}
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Security</label>
                <select
                  {...register('smtpSecurity')}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="tls">TLS (Recommended)</option>
                  <option value="ssl">SSL</option>
                  <option value="none">None</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Username</label>
                <Input
                  {...register('smtpUsername')}
                  placeholder="api@mg.example.com"
                  autoComplete="off"
                  className={errors.smtpUsername ? 'border-destructive' : ''}
                />
                {errors.smtpUsername && <p className="text-xs text-destructive">{errors.smtpUsername.message}</p>}
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Password</label>
                <div className="relative">
                  <Input
                    {...register('smtpPassword')}
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="off"
                    className={errors.smtpPassword ? 'border-destructive pr-10' : 'pr-10'}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="absolute right-0 top-0 h-10 w-10 text-muted-foreground hover:text-foreground"
                    onClick={() => setShowPassword((v) => !v)}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </Button>
                </div>
                {errors.smtpPassword && <p className="text-xs text-destructive">{errors.smtpPassword.message}</p>}
              </div>
            </div>
          </>
        )}

        {protocol === 'api' && provider === 'sendgrid' && (
          <div className="space-y-2">
            <label className="text-sm font-medium">SendGrid API Key</label>
            <Input {...register('apiKey')} type="password" placeholder="SG.xxxxxxxxxxxxxx" />
          </div>
        )}

        {protocol === 'api' && provider === 'mailgun' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2 md:col-span-2">
              <label className="text-sm font-medium">Mailgun API Key</label>
              <Input {...register('apiKey')} type="password" placeholder="key-xxxxxxxxxxxxxx" />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Domain</label>
              <Input {...register('domain')} placeholder="mg.example.com" />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Region</label>
              <select
                {...register('region')}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="us">US</option>
                <option value="eu">EU</option>
              </select>
            </div>
          </div>
        )}

        {protocol === 'api' && provider === 'ses' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2 md:col-span-2">
              <label className="text-sm font-medium">Region</label>
              <Input {...register('region')} placeholder="us-east-1" />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Access Key</label>
              <Input {...register('accessKey')} placeholder="AKIAIOSFODNN7EXAMPLE" />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Secret Key</label>
              <Input {...register('secretKey')} type="password" placeholder="wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY" />
            </div>
          </div>
        )}

        <hr className="border-border" />

        <div className="space-y-2">
          <label className="text-sm font-medium">'From' Email Address</label>
          <Input
            {...register('fromAddress')}
            type="email"
            placeholder="notifications@example.com"
            className={errors.fromAddress ? 'border-destructive' : ''}
          />
          {errors.fromAddress ? (
            <p className="text-xs text-destructive">{errors.fromAddress.message}</p>
          ) : (
            <p className="text-xs text-muted-foreground">Default address used when sending system emails.</p>
          )}
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={handleTest}
            loading={testConnection.isPending}
            disabled={testConnection.isPending || isSubmitting}
          >
            <RefreshCw size={14} className="mr-2" />
            Test Connection
          </Button>
          <Button type="submit" loading={isSubmitting} disabled={isSubmitting || testConnection.isPending}>
            Save Changes
          </Button>
        </div>
      </form>
    </div>
  );
}
