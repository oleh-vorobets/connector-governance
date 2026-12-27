import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';
import { Icon } from './Icon';
import { StatusMark, type TMarkStatus } from './StatusMark';

type TStatus = TMarkStatus | 'approved' | 'blocked' | 'restored';

interface IStatusLabelProps {
  status: TStatus;
  children: ReactNode;
}

const looks: Record<TStatus, string> = {
  approved: 'text-primary',
  blocked: 'text-ink',
  confirmed: 'text-primary',
  outstanding: 'text-ink',
  failed: 'text-danger',
  silent: 'text-ink',
  restored: 'text-danger',
};

export function StatusLabel({ status, children }: IStatusLabelProps) {
  return (
    <span
      className={cn(
        'inline-flex items-baseline gap-2 align-middle font-semibold',
        looks[status],
      )}
    >
      {status === 'approved' ||
      status === 'blocked' ||
      status === 'restored' ? (
        <Icon name={status} className="size-4.5 self-center" />
      ) : (
        <StatusMark status={status} />
      )}
      {children}
    </span>
  );
}
