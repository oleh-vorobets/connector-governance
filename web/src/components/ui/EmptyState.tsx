import type { ReactNode } from 'react';

interface IEmptyStateProps {
  title: string;
  /** What will appear here, or what to do next. */
  children: ReactNode;
  action?: ReactNode;
}

export function EmptyState({ title, children, action }: IEmptyStateProps) {
  return (
    <div className="flex flex-col items-start gap-2 rounded-lg border border-line bg-surface px-6 py-10 sm:px-10">
      <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
      <div className="max-w-prose text-muted">{children}</div>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
