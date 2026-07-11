import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Button } from '@shared/ui/button';
import { Input } from '@shared/ui/input';
import { Label } from '@shared/ui/label';
import { useConnectIntegration } from '../model/useIntegrations';
import { useWebhookEvents } from '@features/webhook-management/model/useWebhooks';
import type { ConnectorType } from '@entities/integration';

interface Props {
  connectorType: ConnectorType;
  onClose: () => void;
}

interface SlackConfig { webhookUrl: string; channel: string }
interface ZapierConfig { hookUrl: string }
interface WooCommerceConfig { siteUrl: string; consumerKey: string; consumerSecret: string }

const CONFIG_FIELDS: Record<ConnectorType, Array<{ name: string; label: string; placeholder: string; type?: string }>> = {
  slack: [
    { name: 'webhookUrl', label: 'Incoming Webhook URL', placeholder: 'https://hooks.slack.com/services/...' },
    { name: 'channel', label: 'Channel (optional)', placeholder: '#general' },
  ],
  zapier: [
    { name: 'hookUrl', label: 'Zapier Hook URL', placeholder: 'https://hooks.zapier.com/hooks/catch/...' },
  ],
  woocommerce: [
    { name: 'siteUrl', label: 'Store URL', placeholder: 'https://your-store.com' },
    { name: 'consumerKey', label: 'Consumer Key', placeholder: 'ck_...' },
    { name: 'consumerSecret', label: 'Consumer Secret', placeholder: 'cs_...', type: 'password' },
  ],
};

export function ConnectWizard({ connectorType, onClose }: Props) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [config, setConfig] = useState<Record<string, string>>({});
  const [selectedEvents, setSelectedEvents] = useState<string[]>([]);

  const { data: events } = useWebhookEvents();
  const connectMutation = useConnectIntegration();

  const { register, handleSubmit, formState: { errors } } = useForm<Record<string, string>>();

  const handleConfigSubmit = (data: Record<string, string>) => {
    setConfig(data);
    setStep(2);
  };

  const handleConnect = async () => {
    await connectMutation.mutateAsync({
      name: connectorType,
      connectorType,
      subscribedEvents: selectedEvents,
      config,
    });
    setStep(3);
  };

  if (step === 3) {
    return (
      <div className="space-y-4 text-center">
        <div className="text-4xl">✅</div>
        <p className="font-medium">Integration connected successfully!</p>
        <Button onClick={onClose} className="w-full">Done</Button>
      </div>
    );
  }

  if (step === 2) {
    return (
      <div className="space-y-4">
        <p className="text-sm font-medium">Step 2: Select events to subscribe</p>
        <div className="border rounded-md p-3 space-y-1 max-h-48 overflow-y-auto">
          {(events ?? []).map((e) => (
            <label key={e.eventType} className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={selectedEvents.includes(e.eventType)}
                onChange={(ev) => {
                  if (ev.target.checked) {
                    setSelectedEvents((prev) => [...prev, e.eventType]);
                  } else {
                    setSelectedEvents((prev) => prev.filter((t) => t !== e.eventType));
                  }
                }}
              />
              <span className="font-mono">{e.eventType}</span>
            </label>
          ))}
        </div>
        <div className="flex gap-2">
          <Button
            onClick={handleConnect}
            disabled={selectedEvents.length === 0 || connectMutation.isPending}
            className="flex-1"
          >
            {connectMutation.isPending ? 'Connecting…' : 'Connect'}
          </Button>
          <Button type="button" variant="outline" onClick={() => setStep(1)}>Back</Button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(handleConfigSubmit)} className="space-y-4">
      <p className="text-sm font-medium">Step 1: Configure connection</p>
      {CONFIG_FIELDS[connectorType].map((field) => (
        <div key={field.name} className="space-y-1">
          <Label htmlFor={field.name}>{field.label}</Label>
          <Input
            id={field.name}
            type={field.type ?? 'text'}
            placeholder={field.placeholder}
            {...register(field.name, { required: `${field.label} is required` })}
          />
          {errors[field.name] && (
            <p className="text-xs text-destructive">{errors[field.name]?.message as string}</p>
          )}
        </div>
      ))}
      <div className="flex gap-2">
        <Button type="submit" className="flex-1">Next</Button>
        <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
      </div>
    </form>
  );
}
