import { cn } from '@/utils/cn';

export type TMarkStatus = 'confirmed' | 'outstanding' | 'failed' | 'silent';

const looks: Record<TMarkStatus, string> = {
  confirmed: 'border-primary bg-primary',
  outstanding: 'border-control bg-surface',
  failed: 'border-danger bg-danger',
  silent: 'border-dashed border-control',
};

const marks: Partial<Record<TMarkStatus, string>> = {
  confirmed: 'm2.5 6.3 2.4 2.4 4.6-5',
  failed: 'M6 2.5v4M6 9.5v.01',
};

/**
 * Its outline and mark tell the status apart without the colour. Decorative:
 * the words next to it carry the meaning.
 */
export function StatusMark({ status }: { status: TMarkStatus }) {
  const mark = marks[status];

  return (
    <span
      aria-hidden="true"
      data-status={status}
      className={cn(
        'flex size-4.5 shrink-0 items-center justify-center self-center rounded-full border-2',
        looks[status],
      )}
    >
      {mark && (
        <svg
          viewBox="0 0 12 12"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="size-3 text-on-primary"
        >
          <path d={mark} />
        </svg>
      )}
    </span>
  );
}
