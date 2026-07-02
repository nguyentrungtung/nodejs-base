import { PageHeader } from '@shared/ui/page-header';
import { ScheduledJobList } from '@features/scheduled-jobs/ui/ScheduledJobList';

export function ScheduledJobsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Scheduled Jobs"
        description="View and manage recurring background jobs"
      />
      <ScheduledJobList />
    </div>
  );
}
