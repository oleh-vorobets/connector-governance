import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { PageHeader } from '@/components/common/PageHeader';
import { TableSkeleton } from '@/components/ui/Skeleton';
import { PolicyHistory } from '@/features/history/PolicyHistory';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('shell');
  return { title: t('history') };
}

export default async function HistoryPage() {
  const [shell, t] = await Promise.all([
    getTranslations('shell'),
    getTranslations('history'),
  ]);

  return (
    <>
      <PageHeader title={shell('history')}>
        <p>{t('description')}</p>
      </PageHeader>
      <Suspense fallback={<TableSkeleton columns={[10, 25, 24, 26, 15]} />}>
        <PolicyHistory />
      </Suspense>
    </>
  );
}
