import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';

interface ITableProps {
  /** Names the table for screen readers. */
  label: string;
  /** Column headings, in the order of the cells. */
  columns: string[];
  children: ReactNode;
}

interface ITableRowProps {
  /** `pending` is chosen but not in force yet. */
  tone?: 'plain' | 'pending';
  children: ReactNode;
}

const tones: Record<NonNullable<ITableRowProps['tone']>, string> = {
  plain: '',
  pending: 'bg-pending-tint',
};

interface ITableCellProps {
  /** The heading of its column, shown beside the value on a narrow screen. */
  label: string;
  /** The cell that names its row, one per row. */
  rowHeader?: boolean;
  /** Tints the cell: something is still missing here. */
  outstanding?: boolean;
  className?: string;
  children: ReactNode;
}

/**
 * On a narrow screen each row becomes a block of labelled values. The roles are
 * explicit because browsers drop table semantics when `display` changes.
 */
export function Table({ label, columns, children }: ITableProps) {
  return (
    <div className="overflow-clip rounded-lg border border-line bg-surface">
      <table
        role="table"
        aria-label={label}
        className="w-full border-separate border-spacing-0 max-lg:block"
      >
        <thead role="rowgroup" className="max-lg:sr-only">
          <tr role="row">
            {columns.map((column) => (
              <th
                key={column}
                role="columnheader"
                scope="col"
                className="sticky top-0 z-10 h-11 border-b border-line bg-surface px-3 text-left text-sm font-semibold text-muted xl:px-4"
              >
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup" className="max-lg:block">
          {children}
        </tbody>
      </table>
    </div>
  );
}

export function TableRow({ tone = 'plain', children }: ITableRowProps) {
  return (
    <tr
      role="row"
      className={cn(
        'transition-colors last:border-b-0 lg:last:*:border-b-0 max-lg:grid max-lg:border-b sm:max-lg:grid-cols-2 sm:max-lg:gap-x-8 max-lg:border-line max-lg:px-3 max-lg:py-4 min-[22.5rem]:max-lg:px-4',
        tones[tone],
      )}
    >
      {children}
    </tr>
  );
}

export function TableCell({
  label,
  rowHeader = false,
  outstanding = false,
  className,
  children,
}: ITableCellProps) {
  const Cell = rowHeader ? 'th' : 'td';

  return (
    <Cell
      role={rowHeader ? 'rowheader' : 'cell'}
      scope={rowHeader ? 'row' : undefined}
      className={cn(
        'text-left font-normal max-lg:flex max-lg:items-baseline max-lg:gap-4 max-lg:py-1',
        'lg:h-16 lg:border-b lg:border-line lg:px-3 lg:py-3 xl:px-4 lg:align-middle',
        rowHeader &&
          'max-lg:order-first max-lg:col-span-full max-lg:text-lg max-lg:font-semibold',
        outstanding &&
          'bg-pending-tint max-lg:self-start max-lg:-mx-2 max-lg:rounded-md max-lg:px-2',
        className,
      )}
    >
      {!rowHeader && (
        <span
          aria-hidden="true"
          className={cn(
            'w-24 shrink-0 text-sm min-[22.5rem]:w-32 lg:hidden',
            outstanding ? 'text-ink' : 'text-muted',
          )}
        >
          {label}
        </span>
      )}
      <div className="min-w-0">{children}</div>
    </Cell>
  );
}
