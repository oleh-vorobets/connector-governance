'use client';

import { useTranslations } from 'next-intl';
import { useEffect } from 'react';
import { Button } from '@/components/ui/Button';

export interface IErrorMessageProps {
  error: unknown;
  retry: () => void;
}

/** Needs a `page-grid` around it, like `PageHeader`. */
export function ErrorMessage({ error, retry }: IErrorMessageProps) {
  const t = useTranslations('error');

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div role="alert" className="flex flex-col items-start gap-1 pt-6 lg:pt-8">
      <h1 className="text-2xl font-semibold tracking-tight">{t('title')}</h1>
      <p className="max-w-prose text-muted">{t('description')}</p>
      <Button onClick={retry} className="mt-4">
        {t('retry')}
      </Button>
    </div>
  );
}
