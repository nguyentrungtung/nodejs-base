import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { toast } from 'sonner';
import { Input } from '@shared/ui/input';
import { Button } from '@shared/ui/button';
import { useSettings, useUpdateSetting } from '@entities/settings/settings.api';
import type { Setting } from '@entities/settings/settings.types';

function getVal(settings: Setting[], key: string): unknown {
  return settings.find((s) => s.key === key)?.value ?? '';
}

interface ProviderCardProps {
  provider: 'google' | 'facebook';
  title: string;
  idLabel: string;
  idKey: string;
  secretKey: string;
  settings: Setting[];
}

function ProviderCard({ provider, title, idLabel, idKey, secretKey, settings }: ProviderCardProps) {
  const enabled = getVal(settings, `oauth.${provider}.enabled`) === true;
  const currentId = String(getVal(settings, idKey) ?? '');
  const currentSecret = String(getVal(settings, secretKey) ?? '');

  const [clientId, setClientId] = useState(currentId);
  const [clientSecret, setClientSecret] = useState('');
  const [showSecret, setShowSecret] = useState(false);
  const updateSetting = useUpdateSetting();

  const secretPlaceholder = currentSecret === '***' ? '••••••••' : 'Enter secret';

  async function handleToggle() {
    try {
      await updateSetting.mutateAsync({ key: `oauth.${provider}.enabled`, value: !enabled });
      toast.success(`${title} ${!enabled ? 'enabled' : 'disabled'}`);
    } catch {
      toast.error('Failed to update setting');
    }
  }

  async function handleSave() {
    try {
      await updateSetting.mutateAsync({ key: idKey, value: clientId });
      if (clientSecret) {
        await updateSetting.mutateAsync({ key: secretKey, value: clientSecret });
      }
      toast.success(`${title} credentials saved`);
      setClientSecret('');
    } catch {
      toast.error('Failed to save credentials');
    }
  }

  return (
    <div className="rounded-lg border bg-card p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-semibold">{title}</h3>
          <p className="text-sm text-muted-foreground">
            {enabled ? 'Enabled — button appears on login page' : 'Disabled — button hidden on login page'}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          onClick={handleToggle}
          disabled={updateSetting.isPending}
          className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 ${
            enabled ? 'bg-primary' : 'bg-muted-foreground/30'
          }`}
        >
          <span
            className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
              enabled ? 'translate-x-6' : 'translate-x-1'
            }`}
          />
        </button>
      </div>

      <div className="space-y-3">
        <div>
          <label className="text-sm font-medium">{idLabel}</label>
          <Input
            value={clientId}
            onChange={(e) => setClientId(e.target.value)}
            placeholder={`Enter ${idLabel}`}
            className="mt-1"
          />
        </div>
        <div>
          <label className="text-sm font-medium">Client Secret</label>
          <div className="relative mt-1">
            <Input
              type={showSecret ? 'text' : 'password'}
              value={clientSecret}
              onChange={(e) => setClientSecret(e.target.value)}
              placeholder={secretPlaceholder}
              className="pr-10"
            />
            <button
              type="button"
              onClick={() => setShowSecret((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              {showSecret ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
          {currentSecret === '***' && (
            <p className="text-xs text-muted-foreground mt-1">
              A secret is already configured. Leave blank to keep existing value.
            </p>
          )}
        </div>
      </div>

      <Button onClick={handleSave} disabled={updateSetting.isPending} size="sm">
        Save {title} Credentials
      </Button>
    </div>
  );
}

export function SocialAuthConfigForm() {
  const { data: settings = [], isLoading } = useSettings('oauth');

  if (isLoading) {
    return <div className="text-sm text-muted-foreground p-4">Loading...</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold">Xác thực mạng xã hội</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Configure OAuth credentials for Google and Facebook login. Changes take effect immediately without server restart.
        </p>
      </div>

      <ProviderCard
        provider="google"
        title="Google"
        idLabel="Client ID"
        idKey="oauth.google.client_id"
        secretKey="oauth.google.client_secret"
        settings={settings}
      />

      <ProviderCard
        provider="facebook"
        title="Facebook"
        idLabel="App ID"
        idKey="oauth.facebook.app_id"
        secretKey="oauth.facebook.app_secret"
        settings={settings}
      />
    </div>
  );
}
