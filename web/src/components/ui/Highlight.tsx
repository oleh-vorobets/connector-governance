import type { ReactNode } from 'react';

/** Marks how many computers need attention, and nothing else. */
export function Highlight({ children }: { children: ReactNode }) {
  return (
    <mark className="bg-transparent font-bold whitespace-nowrap text-ink [&_a]:underline [&_a]:decoration-2 [&_a]:underline-offset-4 [&_a:hover]:decoration-4">
      {children}
    </mark>
  );
}
