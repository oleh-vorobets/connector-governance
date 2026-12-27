import type { ComponentProps } from 'react';
import { cn } from '@/utils/cn';
import { Icon } from './Icon';

interface ISearchFieldProps extends ComponentProps<'input'> {
  label: string;
}

export function SearchField({ label, className, ...props }: ISearchFieldProps) {
  return (
    <div className={cn('relative', className)}>
      <Icon
        name="search"
        className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted"
      />
      <input
        placeholder={label}
        {...props}
        type="search"
        aria-label={label}
        className="min-h-10 w-full rounded-md border border-control bg-surface pr-4 pl-10 transition-colors placeholder:text-muted hover:border-ink"
      />
    </div>
  );
}
