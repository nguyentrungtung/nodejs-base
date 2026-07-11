import { useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { Button } from '@shared/ui/button';
import { Input } from '@shared/ui/input';
import { Label } from '@shared/ui/label';
import { useCreateWebhook, useUpdateWebhook, useWebhookEvents } from '../model/useWebhooks';
import type { WebhookEndpoint, CreateWebhookEndpointDto } from '@entities/webhook';

interface Props {
  existing?: WebhookEndpoint;
  onClose: () => void;
}

export function WebhookForm({ existing, onClose }: Props) {
  const { data: events } = useWebhookEvents();
  const createMutation = useCreateWebhook();
  const updateMutation = useUpdateWebhook();
  const [revealedSecret, setRevealedSecret] = useState<string | null>(null);
  const [secretCopied, setSecretCopied] = useState(false);

  const { register, handleSubmit, control, formState: { errors, isSubmitting } } = useForm<CreateWebhookEndpointDto>({
    defaultValues: {
      name: existing?.name ?? '',
      targetUrl: existing?.targetUrl ?? '',
      eventTypes: existing?.subscriptions ?? [],
      fieldExclusions: existing?.fieldExclusions ?? [],
    },
  });

  const onSubmit = async (data: CreateWebhookEndpointDto) => {
    if (existing) {
      await updateMutation.mutateAsync({ id: existing.id, dto: data });
      onClose();
    } else {
      const result = await createMutation.mutateAsync(data);
      setRevealedSecret(result.signingSecret);
    }
  };

  const copySecret = async () => {
    if (revealedSecret) {
      await navigator.clipboard.writeText(revealedSecret);
      setSecretCopied(true);
      setTimeout(() => setSecretCopied(false), 2000);
    }
  };

  if (revealedSecret) {
    return (
      <div className="space-y-4">
        <p className="text-sm font-medium text-amber-600">
          Copy this signing secret now — it will not be shown again.
        </p>
        <div className="flex gap-2">
          <Input value={revealedSecret} readOnly className="font-mono text-xs" />
          <Button type="button" variant="outline" size="sm" onClick={copySecret}>
            {secretCopied ? 'Copied!' : 'Copy'}
          </Button>
        </div>
        <Button onClick={onClose} className="w-full">Done</Button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="space-y-1">
        <Label htmlFor="name">Name</Label>
        <Input id="name" {...register('name', { required: 'Name is required' })} />
        {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
      </div>

      <div className="space-y-1">
        <Label htmlFor="targetUrl">Target URL</Label>
        <Input
          id="targetUrl"
          type="url"
          placeholder="https://your-server.com/webhook"
          {...register('targetUrl', {
            required: 'Target URL is required',
            pattern: { value: /^https:\/\//, message: 'Must be an HTTPS URL' },
          })}
        />
        {errors.targetUrl && <p className="text-xs text-destructive">{errors.targetUrl.message}</p>}
      </div>

      <div className="space-y-1">
        <Label>Event Types</Label>
        <Controller
          name="eventTypes"
          control={control}
          rules={{ validate: (v) => v.length > 0 || 'Select at least one event type' }}
          render={({ field }) => (
            <div className="border rounded-md p-3 space-y-1 max-h-40 overflow-y-auto">
              {(events ?? []).map((e) => (
                <label key={e.eventType} className="flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    value={e.eventType}
                    checked={field.value.includes(e.eventType)}
                    onChange={(ev) => {
                      if (ev.target.checked) {
                        field.onChange([...field.value, e.eventType]);
                      } else {
                        field.onChange(field.value.filter((t) => t !== e.eventType));
                      }
                    }}
                  />
                  <span className="font-mono">{e.eventType}</span>
                  {e.description && <span className="text-muted-foreground text-xs">— {e.description}</span>}
                </label>
              ))}
              {!events?.length && <p className="text-xs text-muted-foreground">Loading events…</p>}
            </div>
          )}
        />
        {errors.eventTypes && <p className="text-xs text-destructive">{errors.eventTypes.message}</p>}
      </div>

      <div className="flex gap-2 pt-2">
        <Button type="submit" disabled={isSubmitting} className="flex-1">
          {existing ? 'Save Changes' : 'Create Webhook'}
        </Button>
        <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
      </div>
    </form>
  );
}
