import { cn } from '@/utils/cn';

/** One placeholder block. Give it the size of the content through `className`. */
export function Skeleton({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn('block animate-pulse rounded-md bg-ink/12', className)}
    />
  );
}

/** Stands in for the sentence and the strip in a `PageHeader`. */
export function StatusSkeleton() {
  return (
    <>
      <span className="flex w-full max-w-xl flex-col py-1">
        <Skeleton className="h-4" />
      </span>
      <Skeleton className="h-2 w-full" />
    </>
  );
}

interface ITableSkeletonProps {
  /** The share of the width that each column takes. */
  columns: number[];
  rows?: number;
}

/** Stands in for a `Table` while its rows load. */
export function TableSkeleton({ columns, rows = 6 }: ITableSkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className="rounded-lg border border-line bg-surface"
    >
      <div className="h-11 border-b border-line max-lg:hidden" />
      {Array.from({ length: rows }, (_, row) => (
        <div
          key={row}
          className="flex min-h-16 items-center border-b border-line px-4 last:border-b-0 max-lg:min-h-0 max-lg:flex-col max-lg:items-stretch max-lg:gap-3 max-lg:py-4"
        >
          {columns.map((share, column) => (
            <span
              key={column}
              style={{ flexGrow: share }}
              className="basis-0 max-lg:basis-auto"
            >
              <Skeleton className={column === 0 ? 'h-4 w-2/5' : 'h-4 w-3/5'} />
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}
