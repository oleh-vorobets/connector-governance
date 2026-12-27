'use client';

import type { ReactNode } from 'react';
import { Link, usePathname } from '@/i18n/navigation';
import { cn } from '@/utils/cn';

interface INavLinkProps {
  href: string;
  icon: ReactNode;
  children: ReactNode;
}

export function NavLink({ href, icon, children }: INavLinkProps) {
  const pathname = usePathname();
  const isCurrent =
    pathname === href || (href !== '/' && pathname.startsWith(`${href}/`));

  return (
    <Link
      href={href}
      aria-current={isCurrent ? 'page' : undefined}
      className={cn(
        'flex min-h-11 items-center gap-2 px-3 font-medium transition-colors max-lg:rounded-md lg:min-h-16 lg:border-y-2 lg:border-t-transparent',
        isCurrent
          ? 'text-primary max-lg:bg-primary-tint lg:border-b-primary'
          : 'text-muted hover:text-ink max-lg:hover:bg-band lg:border-b-transparent lg:hover:border-b-control',
      )}
    >
      {icon}
      {children}
    </Link>
  );
}
