import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@shared/api/client';
import { PageHeader } from '@shared/ui/page-header';
import { DataTable } from '@shared/ui/data-table';
import { Input } from '@shared/ui/input';
import { Button } from '@shared/ui/button';
import { useState } from 'react';
import { UAParser } from 'ua-parser-js';

type AuditEntry = {
  id: string;
  actorEmail: string | null;
  action: string;
  entityType: string | null;
  entityId: string | null;
  ipAddress: string | null;
  userAgent?: string | null;
  createdAt: string;
  before: unknown;
  after: unknown;
};

function formatDate(iso: string) {
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

export function AuditLogPage() {
  const [action, setAction] = useState('');
  const [entityType, setEntityType] = useState('');
  const [page, setPage] = useState(1);
  const [expanded, setExpanded] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['audit-logs', action, entityType, page],
    queryFn: () => {
      const params: Record<string, string | number> = { page, size: 20 };
      if (action) params.action = action;
      if (entityType) params.entityType = entityType;
      return apiClient.get('/api/v1/audit-logs', { params }).then(r => r.data);
    },
  });

  const entries: AuditEntry[] = data?.data?.items ?? data?.data ?? [];

  const handleClear = () => {
    setAction('');
    setEntityType('');
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Audit Log" description="Immutable record of all sensitive operations" />

      {/* Filter bar */}
      <div className="flex gap-3 flex-wrap">
        <Input
          placeholder="Filter by action (e.g. auth.login_success)"
          className="max-w-xs"
          value={action}
          onChange={e => { setAction(e.target.value); setPage(1); }}
        />
        <Input
          placeholder="Filter by entity type (e.g. User)"
          className="max-w-xs"
          value={entityType}
          onChange={e => { setEntityType(e.target.value); setPage(1); }}
        />
        <Button variant="outline" onClick={handleClear}>Clear</Button>
      </div>

      <DataTable<AuditEntry>
        columns={[
          { key: 'action', header: 'Action' },
          { key: 'actorEmail', header: 'Actor', cell: row => row.actorEmail ?? 'System' },
          { key: 'entityType', header: 'Entity', cell: row => row.entityType ?? '—' },
          { key: 'ipAddress', header: 'IP', cell: row => row.ipAddress ?? '—' },
          { key: 'createdAt', header: 'Time', cell: row => formatDate(row.createdAt) },
          {
            key: 'details',
            header: '',
            cell: (row) => (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setExpanded(expanded === row.id ? null : row.id)}
              >
                {expanded === row.id ? 'Hide' : 'Details'}
              </Button>
            ),
          },
        ]}
        data={entries}
        loading={isLoading}
      />

      {/* Expanded diff */}
      {expanded && (() => {
        const entry = entries.find(e => e.id === expanded);
        if (!entry) return null;
        
        // Parse User Agent
        let deviceInfo = '—';
        if (entry.userAgent) {
          const parser = new UAParser(entry.userAgent);
          const browser = parser.getBrowser();
          const os = parser.getOS();
          const device = parser.getDevice();
          const deviceType = device.type ? `${device.vendor || ''} ${device.type}`.trim() : 'Desktop';
          deviceInfo = `${browser.name || 'Unknown Browser'} on ${os.name || 'Unknown OS'} (${deviceType})`;
        }

        const hasBefore = entry.before != null && Object.keys(entry.before as object).length > 0;
        const hasAfter = entry.after != null && Object.keys(entry.after as object).length > 0;

        return (
          <div className="border rounded-lg p-4 bg-muted/50 space-y-4">
            <div>
              <h3 className="text-sm font-semibold mb-2">Network & Device Information</h3>
              <div className="text-sm grid grid-cols-2 gap-2 text-muted-foreground">
                <div><span className="font-medium text-foreground">IP Address:</span> {entry.ipAddress || '—'}</div>
                <div><span className="font-medium text-foreground">Device:</span> {deviceInfo}</div>
                <div className="col-span-2"><span className="font-medium text-foreground">Raw User-Agent:</span> {entry.userAgent || '—'}</div>
              </div>
            </div>

            {(hasBefore || hasAfter) && (
              <div>
                <h3 className="text-sm font-semibold mb-3 border-t pt-4">Data Changes</h3>
                <div className="grid grid-cols-2 gap-4">
                  {hasBefore && (
                    <div>
                      <p className="text-xs text-muted-foreground mb-1">Before</p>
                      <pre className="text-xs overflow-auto max-h-48 bg-background border rounded p-2">
                        {JSON.stringify(entry.before, null, 2)}
                      </pre>
                    </div>
                  )}
                  {hasAfter && (
                    <div>
                      <p className="text-xs text-muted-foreground mb-1">After</p>
                      <pre className="text-xs overflow-auto max-h-48 bg-background border rounded p-2">
                        {JSON.stringify(entry.after, null, 2)}
                      </pre>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {/* Pagination */}
      <div className="flex items-center justify-end gap-3">
        <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>
          Previous
        </Button>
        <span className="text-sm text-muted-foreground">Page {page}</span>
        <Button
          variant="outline"
          size="sm"
          disabled={entries.length < 20}
          onClick={() => setPage(p => p + 1)}
        >
          Next
        </Button>
      </div>
    </div>
  );
}
