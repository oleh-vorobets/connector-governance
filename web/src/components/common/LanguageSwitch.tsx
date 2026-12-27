'use client';

import { useLocale } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { Link, usePathname } from '@/i18n/navigation';
import { type TLocale, routing } from '@/i18n/routing';
import { cn } from '@/utils/cn';

const names: Record<TLocale, string> = { en: 'English', uk: 'Українська' };

const itemStyle =
  'inline-flex min-h-8 items-center rounded-md px-2 text-sm xl:px-3';

export function LanguageSwitch({ label }: { label: string }) {
  return (
    <div role="group" aria-label={label} className="flex">
      {/* Not links yet: a click before the query is known would lose it. */}
      <Suspense fallback={<LanguageNames />}>
        <LanguageLinks />
      </Suspense>
    </div>
  );
}

function LanguageNames() {
  return routing.locales.map((locale) => (
    <span key={locale} lang={locale} className={itemStyle}>
      {names[locale]}
    </span>
  ));
}

function LanguageLinks() {
  const current = useLocale();
  const pathname = usePathname();
  const query = useSearchParams().toString();
  const href = query ? `${pathname}?${query}` : pathname;

  return routing.locales.map((locale) => (
    <Link
      key={locale}
      href={href}
      locale={locale}
      lang={locale}
      aria-current={locale === current ? 'true' : undefined}
      className={cn(
        itemStyle,
        'transition-colors',
        locale === current
          ? 'font-semibold underline decoration-2 underline-offset-4'
          : 'text-muted hover:bg-band hover:text-ink',
      )}
    >
      {names[locale]}
    </Link>
  ));
}
