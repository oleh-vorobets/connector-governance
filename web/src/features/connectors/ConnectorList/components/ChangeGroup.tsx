import { type ReactNode, useId } from 'react';
import { StatusLabel } from '@/components/ui/StatusLabel';
import { cn } from '@/utils/cn';

interface IChangeGroupProps {
  status: 'approved' | 'blocked';
  title: string;
  connectors: { id: string; name: string }[];
  /** What to know about this group. */
  children?: ReactNode;
}

export function ChangeGroup({
  status,
  title,
  connectors,
  children,
}: IChangeGroupProps) {
  const titleId = useId();

  return (
    <section
      className={cn(
        'flex flex-col gap-1 rounded-md px-4 py-3',
        status === 'approved' ? 'bg-primary-tint' : 'bg-band',
      )}
    >
      <h3 id={titleId}>
        <StatusLabel status={status}>{title}</StatusLabel>
      </h3>
      <ul
        aria-labelledby={titleId}
        className="grid gap-x-6 font-medium sm:grid-cols-2"
      >
        {connectors.map(({ id, name }) => (
          <li key={id} className="py-0.5">
            {name}
          </li>
        ))}
      </ul>
      {children && <p className="mt-1 text-sm text-muted">{children}</p>}
    </section>
  );
}
