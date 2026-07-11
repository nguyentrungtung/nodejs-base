import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Button } from '@shared/ui/button';
import { Input } from '@shared/ui/input';
import { Label } from '@shared/ui/label';
import { useCreateChannel, useUpdateChannel } from '../model/useChannels';
import type { WebhookInboundChannel, CreateChannelDto } from '@entities/channel';

interface Props {
  existing?: WebhookInboundChannel;
  onClose: () => void;
}

export function ChannelForm({ existing, onClose }: Props) {
  const createMutation = useCreateChannel();
  const updateMutation = useUpdateChannel();
  const [revealedSecret, setRevealedSecret] = useState<string | null>(null);
  const [copiedSecret, setCopiedSecret] = useState(false);

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<CreateChannelDto & { ipAllowlistRaw: string }>({
    defaultValues: {
      name: existing?.name ?? '',
      slug: existing?.slug ?? '',
      rateLimit: existing?.rateLimit ?? 100,
      ipAllowlistRaw: existing?.ipAllowlist?.join(', ') ?? '',
    },
  });

  const parseIpAllowlist = (raw: string): string[] | null => {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    return trimmed.split(',').map((s) => s.trim()).filter(Boolean);
  };

  const onSubmit = async (data: CreateChannelDto & { ipAllowlistRaw: string }) => {
    const ipAllowlist = parseIpAllowlist(data.ipAllowlistRaw);
    if (existing) {
      await updateMutation.mutateAsync({ id: existing.id, dto: { name: data.name, rateLimit: data.rateLimit, ipAllowlist } });
      onClose();
    } else {
      const result = await createMutation.mutateAsync({ name: data.name, slug: data.slug, rateLimit: data.rateLimit, ipAllowlist });
      if (result.signingSecret) setRevealedSecret(result.signingSecret);
    }
  };

  const copySecret = async () => {
    if (revealedSecret) {
      await navigator.clipboard.writeText(revealedSecret);
      setCopiedSecret(true);
      setTimeout(() => setCopiedSecret(false), 2000);
    }
  };

  if (revealedSecret) {
    return (
      <div className="space-y-4">
        <p className="text-sm font-medium text-amber-600">
          Save this signing secret now — it will not be shown again.
        </p>
        <div className="flex gap-2">
          <Input value={revealedSecret} readOnly className="font-mono text-xs" />
          <Button type="button" variant="outline" size="sm" onClick={copySecret}>
            {copiedSecret ? 'Copied!' : 'Copy'}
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

      {!existing && (
        <div className="space-y-1">
          <Label htmlFor="slug">Slug</Label>
          <Input
            id="slug"
            placeholder="my-partner-channel"
            {...register('slug', {
              required: 'Slug is required',
              pattern: { value: /^[a-z0-9-]+$/, message: 'Only lowercase letters, numbers, and hyphens' },
            })}
          />
          {errors.slug && <p className="text-xs text-destructive">{errors.slug.message}</p>}
        </div>
      )}

      <div className="space-y-1">
        <Label htmlFor="rateLimit">Rate Limit (requests/minute)</Label>
        <Input id="rateLimit" type="number" min={1} max={10000} {...register('rateLimit', { valueAsNumber: true })} />
      </div>

      <div className="space-y-1">
        <Label htmlFor="ipAllowlistRaw">IP Allowlist (optional, CIDR ranges, comma-separated)</Label>
        <Input
          id="ipAllowlistRaw"
          placeholder="192.168.1.0/24, 10.0.0.1/32"
          {...register('ipAllowlistRaw')}
        />
        <p className="text-xs text-muted-foreground">Leave empty to allow all IPs.</p>
      </div>

      <div className="flex gap-2 pt-2">
        <Button type="submit" disabled={isSubmitting} className="flex-1">
          {existing ? 'Save Changes' : 'Create Channel'}
        </Button>
        <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
      </div>
    </form>
  );
}
