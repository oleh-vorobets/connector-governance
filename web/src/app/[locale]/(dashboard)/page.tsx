import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { AutoRefresh } from '@/components/common/AutoRefresh';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusSkeleton } from '@/components/ui/Skeleton';
import {
  ConnectorList,
  ConnectorListSkeleton,
} from '@/features/connectors/ConnectorList';
import { PolicyStatus } from '@/features/connectors/PolicyStatus';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('shell');
  return { title: t('connectors') };
}

export default async function ConnectorsPage() {
  const t = await getTranslations('shell');

  return (
    <>
      <AutoRefresh />
      <PageHeader title={t('connectors')}>
        <Suspense fallback={<StatusSkeleton />}>
          <PolicyStatus />
        </Suspense>
      </PageHeader>
      <Suspense fallback={<ConnectorListSkeleton />}>
        <ConnectorList />
      </Suspense>
    </>
  );
}
