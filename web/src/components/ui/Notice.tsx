import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';
import { Icon } from './Icon';

interface INoticeProps {
  children: ReactNode;
  title?: string;
  /** A button or link that helps to recover. */
  action?: ReactNode;
  className?: string;
}

/** An error, announced as soon as it appears. */
export function Notice({ children, title, action, className }: INoticeProps) {
  return (
    <div
      role="alert"
      className={cn(
        'flex items-start gap-3 rounded-lg border border-danger bg-danger-tint px-4 py-3',
        className,
      )}
    >
      <Icon name="failed" className="mt-0.5 text-danger" />
      <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
        {title && <p className="font-semibold">{title}</p>}
        <div>{children}</div>
        {action && <div className="mt-2 empty:hidden">{action}</div>}
      </div>
    </div>
  );
}
