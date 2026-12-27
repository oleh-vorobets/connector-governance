import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

interface IPageFrameProps {
  /** What the bar holds after the product name. */
  bar: ReactNode;
  children: ReactNode;
}

/** The bar over every page, and the column that its content sits in. */
export function PageFrame({ bar, children }: IPageFrameProps) {
  const t = useTranslations('shell');

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#content"
        className="sr-only z-20 rounded-md bg-ink px-5 py-2 font-semibold text-on-primary focus:not-sr-only focus:absolute focus:top-3 focus:left-3"
      >
        {t('skip')}
      </a>
      <header className="page-grid border-b border-line bg-surface">
        <div className="flex min-h-16 flex-wrap items-center justify-between gap-x-8 py-2 lg:flex-nowrap lg:py-0">
          <p className="leading-tight font-semibold tracking-tight sm:text-lg">
            {t('product')}
          </p>
          {bar}
        </div>
      </header>
      <main
        id="content"
        tabIndex={-1}
        className="page-grid flex-1 content-start gap-y-6 pb-12 outline-none"
      >
        {children}
      </main>
    </div>
  );
}
