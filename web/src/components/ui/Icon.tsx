import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';

const shapes = {
  connectors: <path d="M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0V8ZM12 17v4" />,
  computers: <path d="M3 5h18v11H3zM8.5 20h7M12 16v4" />,
  history: <path d="M4 5v4h4M4.6 9A8 8 0 1 1 4 13M12 8v4.5l3 1.8" />,
  approved: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  blocked: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="m6 6 12 12" />
    </>
  ),
  failed: <path d="M12 4 2.8 19.5h18.4L12 4ZM12 10v4.5M12 17v.01" />,
  restored: <path d="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3" />,
  search: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4.5 4.5" />
    </>
  ),
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  signOut: <path d="M10 4H5v16h5M10 12h10M16 8l4 4-4 4" />,
  pending: <path d="M12 3.5a8.5 8.5 0 1 0 8.5 8.5" />,
} satisfies Record<string, ReactNode>;

export type TIconName = keyof typeof shapes;

interface IIconProps {
  name: TIconName;
  className?: string;
}

/** Decorative: the text next to it carries the meaning. */
export function Icon({ name, className }: IIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn('size-5 shrink-0', className)}
    >
      {shapes[name]}
    </svg>
  );
}
