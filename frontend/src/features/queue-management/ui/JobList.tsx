import { useState } from 'react';
import { Button } from '@shared/ui/button';
import { LoadingSpinner } from '@shared/ui/loading-spinner';
import type { JobInfo, JobState } from '@entities/queue';
import { useJobList } from '../model/useQueueStats';
import { JobDetailDrawer } from './JobDetailDrawer';

interface Props {
  queueName: string;
  state: JobState;
}

export function JobList({ queueName, state }: Props) {
  const [page, setPage] = useState(1);
  const [selectedJob, setSelectedJob] = useState<JobInfo | null>(null);

  const { data: jobs, isLoading } = useJobList(queueName, state, page);

  if (isLoading) return <LoadingSpinner className="py-8" />;
  if (!jobs || jobs.length === 0) {
    return <p className="text-center text-muted-foreground py-8">No {state} jobs</p>;
  }

  return (
    <>
      <div className="rounded-md border overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/50">
            <tr>
              <th className="px-4 py-2 text-left font-medium">Job Name</th>
              <th className="px-4 py-2 text-left font-medium">Attempts</th>
              <th className="px-4 py-2 text-left font-medium">Created</th>
              <th className="px-4 py-2 text-left font-medium">Processed</th>
              <th className="px-4 py-2 text-left font-medium w-8"></th>
            </tr>
          </thead>
          <tbody>
            {jobs.map((job) => (
              <tr
                key={job.id}
                className="border-t hover:bg-accent/50 cursor-pointer"
                onClick={() => setSelectedJob(job)}
              >
                <td className="px-4 py-2 font-mono text-xs">{job.name}</td>
                <td className="px-4 py-2">{job.attemptsMade}/{job.maxAttempts}</td>
                <td className="px-4 py-2 text-muted-foreground">
                  {new Date(job.createdAt).toLocaleString()}
                </td>
                <td className="px-4 py-2 text-muted-foreground">
                  {job.processedAt ? new Date(job.processedAt).toLocaleString() : '-'}
                </td>
                <td className="px-4 py-2">
                  {job.failedReason && (
                    <span className="text-xs text-destructive truncate max-w-24 block" title={job.failedReason}>
                      {job.failedReason.slice(0, 20)}…
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex justify-between items-center mt-3 text-sm">
        <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>
          Previous
        </Button>
        <span className="text-muted-foreground">Page {page}</span>
        <Button variant="outline" size="sm" disabled={jobs.length < 20} onClick={() => setPage(p => p + 1)}>
          Next
        </Button>
      </div>

      <JobDetailDrawer
        job={selectedJob}
        queueName={queueName}
        open={!!selectedJob}
        onClose={() => setSelectedJob(null)}
      />
    </>
  );
}
