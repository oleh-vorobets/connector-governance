import { cn } from '@/utils/cn';
import type { TMarkStatus } from './StatusMark';

const order: TMarkStatus[] = ['confirmed', 'outstanding', 'failed', 'silent'];

const looks: Record<TMarkStatus, string> = {
  confirmed: 'bg-primary',
  outstanding: 'bg-control/45',
  failed: 'bg-danger',
  silent: 'border border-control bg-surface',
};

const MAX_CELLS = 60;

/** Decorative: the sentence beside it gives the exact numbers. */
export function CoverageStrip({
  counts,
}: {
  counts: Record<TMarkStatus, number>;
}) {
  const present = order.filter((status) => counts[status] > 0);
  const total = present.reduce((sum, status) => sum + counts[status], 0);
  if (total === 0) return null;

  // Keyed by place: a cell stays and changes its look when a computer confirms.
  const isGrouped = total > MAX_CELLS;
  const parts = isGrouped
    ? present.map((status) => ({ status, share: counts[status] }))
    : present.flatMap((status) =>
        Array.from({ length: counts[status] }, () => ({ status, share: 1 })),
      );

  return (
    <div
      aria-hidden="true"
      className="flex h-2 w-full gap-0.5 overflow-hidden rounded-full"
    >
      {parts.map(({ status, share }, place) => (
        <span
          key={place}
          data-status={status}
          style={{ flexGrow: share }}
          className={cn(
            'shrink-0 basis-0 transition-colors',
            // 60 parts and their gaps still have to fit on a 320px screen.
            isGrouped ? 'min-w-2' : 'min-w-0.5',
            looks[status],
          )}
        />
      ))}
    </div>
  );
}
