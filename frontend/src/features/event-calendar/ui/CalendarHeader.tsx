// T019 (plan.md) — Calendar month header with Prev/Next navigation

import { ChevronLeft, ChevronRight, Settings } from 'lucide-react';

interface CalendarHeaderProps {
  label: string;
  onPrev: () => void;
  onNext: () => void;
  /** Optional callback to open notification settings modal (Phase 8) */
  onSettings?: () => void;
}

export function CalendarHeader({ label, onPrev, onNext, onSettings }: CalendarHeaderProps) {
  return (
    <div className="flex items-center justify-between">
      <button
        onClick={onPrev}
        className="inline-flex items-center gap-1 rounded-md px-3 py-2 text-sm font-medium border border-border hover:bg-accent transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label="Previous month"
      >
        <ChevronLeft className="h-4 w-4" />
        Prev
      </button>

      <div className="flex items-center gap-2">
        <h2 className="text-lg font-semibold">{label}</h2>
        {onSettings && (
          <button
            onClick={onSettings}
            className="rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-accent-foreground transition-colors"
            aria-label="Notification settings"
          >
            <Settings className="h-4 w-4" />
          </button>
        )}
      </div>

      <button
        onClick={onNext}
        className="inline-flex items-center gap-1 rounded-md px-3 py-2 text-sm font-medium border border-border hover:bg-accent transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label="Next month"
      >
        Next
        <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  );
}
