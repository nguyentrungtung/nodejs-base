import { useState } from 'react';
import { subDays } from 'date-fns';
import { PageHeader } from '@shared/ui/page-header';
import { Can } from '@shared/ui/Can';
import { Tabs, TabsList, TabsTrigger } from '@shared/ui/tabs';
import { ReportPanel, TimeRangePicker } from '@features/analytics-reports';
import type { ReportType, TimeRange } from '@entities/analytics';

const REPORT_TYPES: { value: ReportType; label: string }[] = [
  { value: 'user-activity', label: 'User Activity' },
  { value: 'storage', label: 'Storage' },
  { value: 'notifications', label: 'Notifications' },
  { value: 'jobs', label: 'Jobs' },
];

function defaultRange(): TimeRange {
  const to = new Date();
  const from = subDays(to, 30);
  return { preset: '30d', from, to };
}

export function ReportsPage() {
  const [selectedType, setSelectedType] = useState<ReportType>('user-activity');
  const [range, setRange] = useState<TimeRange>(defaultRange);

  return (
    <Can permission="analytics.view">
      <div className="space-y-6">
        <PageHeader
          title="Reports"
          description="Analyze trends and export data for any time range."
        />

        <div className="space-y-4">
          <Tabs value={selectedType} onValueChange={(v) => setSelectedType(v as ReportType)}>
            <TabsList>
              {REPORT_TYPES.map((t) => (
                <TabsTrigger key={t.value} value={t.value}>
                  {t.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>

          <TimeRangePicker value={range} onChange={setRange} />

          <ReportPanel reportType={selectedType} range={range} />
        </div>
      </div>
    </Can>
  );
}
