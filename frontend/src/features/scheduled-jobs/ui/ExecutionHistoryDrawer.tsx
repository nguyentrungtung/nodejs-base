import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@shared/ui/dialog';
import { Button } from '@shared/ui/button';
import { LoadingSpinner } from '@shared/ui/loading-spinner';
import { useExecutionLogs } from '../model/useScheduledJobs';
import type { JobExecutionLog } from '@entities/queue';

interface Props {
  scheduledJobId: string | null;
  onClose: () => void;
}

function LogRow({ log }: { log: JobExecutionLog }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="border rounded-md p-3 space-y-1">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className={`text-xs font-medium px-1.5 py-0.5 rounded ${
            log.success ? 'bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300'
                        : 'bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300'
          }`}>
            {log.success ? 'OK' : 'FAIL'}
          </span>
          <span className="text-xs text-muted-foreground">
            {new Date(log.startedAt).toLocaleString()}
          </span>
          {log.durationMs != null && (
            <span className="text-xs text-muted-foreground">{log.durationMs}ms</span>
          )}
        </div>
        <span className="text-xs text-muted-foreground">{log.triggeredBy}</span>
      </div>
      {log.errorMessage && (
        <div>
          <button
            className="text-xs text-destructive underline"
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? 'Hide error' : 'Show error'}
          </button>
          {expanded && (
            <pre className="mt-1 text-xs bg-muted rounded p-2 overflow-x-auto whitespace-pre-wrap break-words">
              {log.errorMessage}
            </pre>
          )}
        </div>
      )}
    </div>
  );
}

export function ExecutionHistoryDrawer({ scheduledJobId, onClose }: Props) {
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const { data, isLoading } = useExecutionLogs(scheduledJobId, page, pageSize);

  const totalPages = data ? Math.ceil(data.total / pageSize) : 1;

  return (
    <Dialog open={scheduledJobId !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl max-h-[80vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Execution History</DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto space-y-2 pr-1">
          {isLoading && <LoadingSpinner className="py-8" />}
          {!isLoading && (!data || data.items.length === 0) && (
            <p className="text-center text-muted-foreground py-8">No execution logs yet</p>
          )}
          {data?.items.map((log) => (
            <LogRow key={log.id} log={log} />
          ))}
        </div>

        {data && totalPages > 1 && (
          <div className="flex items-center justify-between pt-3 border-t">
            <span className="text-xs text-muted-foreground">
              Page {page} of {totalPages} · {data.total} total
            </span>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                Prev
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
