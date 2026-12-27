'use client';

import { useLinkStatus } from 'next/link';
import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';

/** Pulses while the page of the link around it loads. */
export function PendingCount({ children }: { children: ReactNode }) {
  const { pending } = useLinkStatus();

  return (
    <span className={cn('font-semibold', pending && 'animate-pulse')}>
      {children}
    </span>
  );
}
