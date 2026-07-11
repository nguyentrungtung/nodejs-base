import { subDays } from 'date-fns';
import { Button } from '@shared/ui/button';
import type { TimeRange } from '@entities/analytics';

interface TimeRangePickerProps {
  value: TimeRange;
  onChange: (range: TimeRange) => void;
}

const PRESETS: { label: string; preset: TimeRange['preset']; days: number }[] = [
  { label: '7 days', preset: '7d', days: 7 },
  { label: '30 days', preset: '30d', days: 30 },
  { label: '90 days', preset: '90d', days: 90 },
];

function toDateStr(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function TimeRangePicker({ value, onChange }: TimeRangePickerProps) {
  function handlePreset(preset: (typeof PRESETS)[number]) {
    const to = new Date();
    const from = subDays(to, preset.days);
    onChange({ preset: preset.preset, from, to });
  }

  function handleCustomFrom(e: React.ChangeEvent<HTMLInputElement>) {
    const from = new Date(e.target.value + 'T00:00:00.000Z');
    if (!isNaN(from.getTime()) && from < value.to) {
      onChange({ preset: 'custom', from, to: value.to });
    }
  }

  function handleCustomTo(e: React.ChangeEvent<HTMLInputElement>) {
    const to = new Date(e.target.value + 'T23:59:59.999Z');
    if (!isNaN(to.getTime()) && value.from < to) {
      onChange({ preset: 'custom', from: value.from, to });
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {PRESETS.map((p) => (
        <Button
          key={p.preset}
          variant={value.preset === p.preset ? 'default' : 'outline'}
          size="sm"
          onClick={() => handlePreset(p)}
        >
          {p.label}
        </Button>
      ))}
      <div className="flex items-center gap-1 ml-2">
        <input
          type="date"
          value={toDateStr(value.from)}
          onChange={handleCustomFrom}
          className="h-8 rounded border border-input bg-background px-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
        />
        <span className="text-muted-foreground text-sm">–</span>
        <input
          type="date"
          value={toDateStr(value.to)}
          onChange={handleCustomTo}
          className="h-8 rounded border border-input bg-background px-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
        />
      </div>
    </div>
  );
}
