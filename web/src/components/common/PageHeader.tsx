import type { ReactNode } from 'react';

interface IPageHeaderProps {
  title: string;
  /** The line under the heading, such as the state of the policy. */
  children?: ReactNode;
  /** What to do next, when the page has nothing else. */
  action?: ReactNode;
}

export function PageHeader({ title, children, action }: IPageHeaderProps) {
  return (
    <header className="flex flex-col gap-1 pt-6 lg:pt-8">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      {children && (
        <div className="flex flex-col gap-4 text-pretty text-muted [&>p]:max-w-3xl">
          {children}
        </div>
      )}
      {action && <div className="mt-4">{action}</div>}
    </header>
  );
}
