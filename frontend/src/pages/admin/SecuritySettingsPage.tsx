import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { apiClient } from '@shared/api/client';
import { PageHeader } from '@shared/ui/page-header';
import { Button } from '@shared/ui/button';
import { Input } from '@shared/ui/input';

type Setting = { key: string; value: unknown; description: string | null };

const schema = z.object({
  'security.require_2fa': z.boolean(),
  'security.lockout_enabled': z.boolean(),
  'security.lockout_threshold': z.coerce.number().int().min(3).max(20),
  'security.lockout_duration_min': z.coerce.number().int().min(5).max(1440),
  'security.password_min_length': z.coerce.number().int().min(6).max(128),
  'security.password_require_upper': z.boolean(),
  'security.password_require_number': z.boolean(),
  'security.password_require_special': z.boolean(),
  'security.max_sessions_per_user': z.coerce.number().int().min(1).max(100),
});
type FormValues = z.infer<typeof schema>;

function toFormValues(settings: Setting[]): FormValues {
  const map = Object.fromEntries(settings.map((s) => [s.key, s.value]));
  return {
    'security.require_2fa': Boolean(map['security.require_2fa']),
    'security.lockout_enabled': Boolean(map['security.lockout_enabled'] ?? true),
    'security.lockout_threshold': Number(map['security.lockout_threshold'] ?? 5),
    'security.lockout_duration_min': Number(map['security.lockout_duration_min'] ?? 15),
    'security.password_min_length': Number(map['security.password_min_length'] ?? 8),
    'security.password_require_upper': Boolean(map['security.password_require_upper']),
    'security.password_require_number': Boolean(map['security.password_require_number'] ?? true),
    'security.password_require_special': Boolean(map['security.password_require_special']),
    'security.max_sessions_per_user': Number(map['security.max_sessions_per_user'] ?? 10),
  };
}

interface ToggleProps {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}

function Toggle({ label, description, checked, onChange }: ToggleProps) {
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <div>
        <p className="text-sm font-medium">{label}</p>
        {description && <p className="text-xs text-muted-foreground mt-0.5">{description}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-5 w-9 shrink-0 rounded-full border-2 border-transparent transition-colors focus:outline-none ${
          checked ? 'bg-primary' : 'bg-muted-foreground/30'
        }`}
      >
        <span
          className={`pointer-events-none inline-block h-4 w-4 rounded-full bg-white shadow-lg transition-transform ${
            checked ? 'translate-x-4' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  );
}

export function SecuritySettingsPage() {
  const queryClient = useQueryClient();

  const { data: settings = [], isLoading } = useQuery<Setting[]>({
    queryKey: ['settings', 'security'],
    queryFn: () => apiClient.get('/api/v1/settings/security').then((r) => r.data.data),
  });

  const { register, handleSubmit, control, reset, formState: { isDirty, isSubmitting } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    values: isLoading ? undefined : toFormValues(settings),
  });

  const saveMutation = useMutation({
    mutationFn: (data: FormValues) => apiClient.patch('/api/v1/settings/security', data),
    onSuccess: () => {
      toast.success('Security settings saved');
      queryClient.invalidateQueries({ queryKey: ['settings', 'security'] });
      reset(undefined, { keepValues: true });
    },
    onError: () => toast.error('Failed to save settings'),
  });

  if (isLoading) return <div className="text-sm text-muted-foreground p-4">Loading…</div>;

  return (
    <div className="space-y-6 max-w-2xl">
      <PageHeader
        title="Security Settings"
        description="Configure authentication and password policies"
      />

      <form onSubmit={handleSubmit((d) => saveMutation.mutate(d))} className="space-y-5">

        {/* Two-Factor Authentication */}
        <section className="rounded-lg border bg-card p-5 space-y-1">
          <h3 className="text-sm font-semibold mb-3">Two-Factor Authentication</h3>
          <Controller
            name="security.require_2fa"
            control={control}
            render={({ field }) => (
              <Toggle
                label="Require 2FA for all users"
                description="Users must set up 2FA before they can access their account"
                checked={field.value}
                onChange={field.onChange}
              />
            )}
          />
        </section>

        {/* Account Lockout */}
        <section className="rounded-lg border bg-card p-5 space-y-1">
          <h3 className="text-sm font-semibold mb-3">Account Lockout</h3>
          <Controller
            name="security.lockout_enabled"
            control={control}
            render={({ field }) => (
              <Toggle
                label="Enable account lockout"
                description="Temporarily lock accounts after repeated failed login attempts"
                checked={field.value}
                onChange={field.onChange}
              />
            )}
          />
          <div className="grid grid-cols-2 gap-4 pt-2">
            <div className="space-y-1">
              <label className="text-xs font-medium">Failed attempts before lockout</label>
              <Input type="number" min={3} max={20} {...register('security.lockout_threshold')} />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">Lockout duration (minutes)</label>
              <Input type="number" min={5} max={1440} {...register('security.lockout_duration_min')} />
            </div>
          </div>
        </section>

        {/* Password Policy */}
        <section className="rounded-lg border bg-card p-5 space-y-1">
          <h3 className="text-sm font-semibold mb-3">Password Policy</h3>
          <div className="space-y-1 pb-2">
            <label className="text-xs font-medium">Minimum password length</label>
            <Input type="number" min={6} max={128} className="w-32" {...register('security.password_min_length')} />
          </div>
          <div className="divide-y">
            <Controller
              name="security.password_require_upper"
              control={control}
              render={({ field }) => (
                <Toggle label="Require uppercase letter" checked={field.value} onChange={field.onChange} />
              )}
            />
            <Controller
              name="security.password_require_number"
              control={control}
              render={({ field }) => (
                <Toggle label="Require number" checked={field.value} onChange={field.onChange} />
              )}
            />
            <Controller
              name="security.password_require_special"
              control={control}
              render={({ field }) => (
                <Toggle label="Require special character" checked={field.value} onChange={field.onChange} />
              )}
            />
          </div>
        </section>

        {/* Sessions */}
        <section className="rounded-lg border bg-card p-5">
          <h3 className="text-sm font-semibold mb-3">Sessions</h3>
          <div className="space-y-1">
            <label className="text-xs font-medium">Max concurrent sessions per user</label>
            <Input type="number" min={1} max={100} className="w-32" {...register('security.max_sessions_per_user')} />
          </div>
        </section>

        <div className="flex justify-end">
          <Button type="submit" loading={isSubmitting || saveMutation.isPending} disabled={!isDirty}>
            Save changes
          </Button>
        </div>
      </form>
    </div>
  );
}
