import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@shared/api/client';
import { PageHeader } from '@shared/ui/page-header';
import { Button } from '@shared/ui/button';
import { Input } from '@shared/ui/input';
import { Can } from '@shared/ui/Can';
import { useState } from 'react';

type Setting = {
  id: string;
  key: string;
  value: unknown;
  type: string;
  group: string;
  isPublic: boolean;
  description: string | null;
  updatedAt: string;
};

export function SettingsPage() {
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['settings'],
    queryFn: () => apiClient.get('/api/v1/settings').then(r => r.data.data),
  });

  const settings: Setting[] = Array.isArray(data) ? data : [];
  const groups = [...new Set(settings.map(s => s.group))].sort();

  const update = useMutation({
    mutationFn: ({ key, value }: { key: string; value: unknown }) =>
      apiClient.patch(`/api/v1/settings/${key}`, { value }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['settings'] }),
  });

  if (isLoading) return <div>Loading...</div>;

  return (
    <div className="space-y-6 max-w-3xl">
      <PageHeader title="Application Settings" description="Runtime configuration managed via API" />

      {groups.map(group => (
        <div key={group} className="border rounded-lg bg-card">
          <div className="px-6 py-4 border-b">
            <h2 className="font-semibold capitalize">{group}</h2>
          </div>
          <div className="divide-y">
            {settings.filter(s => s.group === group).map(setting => (
              <SettingRow
                key={setting.key}
                setting={setting}
                onUpdate={(value) => update.mutate({ key: setting.key, value })}
                saving={update.isPending}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function SettingRow({
  setting,
  onUpdate,
  saving,
}: {
  setting: Setting;
  onUpdate: (value: unknown) => void;
  saving: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(JSON.stringify(setting.value)).replace(/^"|"$/g, ''));

  const handleSave = () => {
    onUpdate(draft);
    setEditing(false);
  };

  return (
    <div className="flex items-center justify-between px-6 py-3">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-mono font-medium">{setting.key}</p>
        {setting.description && (
          <p className="text-xs text-muted-foreground mt-0.5">{setting.description}</p>
        )}
      </div>
      <div className="flex items-center gap-2 ml-4">
        {editing ? (
          <>
            <Input
              className="h-8 w-48 text-sm font-mono"
              value={draft}
              onChange={e => setDraft(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') handleSave(); if (e.key === 'Escape') setEditing(false); }}
              autoFocus
            />
            <Button size="sm" onClick={handleSave} loading={saving}>Save</Button>
            <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>Cancel</Button>
          </>
        ) : (
          <>
            <span className="text-sm font-mono text-muted-foreground">
              {String(JSON.stringify(setting.value)).replace(/^"|"$/g, '')}
            </span>
            <Can permission="settings.manage">
              <Button size="sm" variant="ghost" onClick={() => setEditing(true)}>Edit</Button>
            </Can>
          </>
        )}
      </div>
    </div>
  );
}
