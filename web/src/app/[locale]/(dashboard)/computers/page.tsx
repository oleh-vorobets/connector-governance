import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { AutoRefresh } from '@/components/common/AutoRefresh';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusSkeleton } from '@/components/ui/Skeleton';
import {
  ComputerList,
  ComputerListSkeleton,
} from '@/features/computers/ComputerList';
import { ComputersSummary } from '@/features/computers/ComputersSummary';
import { readComputerFilter } from '@/schemas/computers';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('shell');
  return { title: t('computers') };
}

export default async function ComputersPage({
  searchParams,
}: PageProps<'/[locale]/computers'>) {
  const t = await getTranslations('shell');

  return (
    <>
      <AutoRefresh />
      <PageHeader title={t('computers')}>
        <Suspense fallback={<StatusSkeleton />}>
          {searchParams.then((params) => (
            <ComputersSummary filter={readComputerFilter(params)} />
          ))}
        </Suspense>
      </PageHeader>
      <Suspense fallback={<ComputerListSkeleton />}>
        {searchParams.then((params) => (
          <ComputerList filter={readComputerFilter(params)} />
        ))}
      </Suspense>
    </>
  );
}
