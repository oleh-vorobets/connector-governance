import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { LanguageSwitch } from '@/components/common/LanguageSwitch';
import { PageFrame } from '@/components/layouts/AppShell';
import { Skeleton } from '@/components/ui/Skeleton';
import { SignInForm } from '@/features/auth/SignInForm';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('signIn');
  return { title: t('title') };
}

export default async function LoginPage({
  searchParams,
}: PageProps<'/[locale]/login'>) {
  const t = await getTranslations('signIn');
  const shell = await getTranslations('shell');

  return (
    <PageFrame
      bar={
        <div className="-mr-2 xl:-mr-3">
          <LanguageSwitch label={shell('language')} />
        </div>
      }
    >
      <div className="mx-auto mt-8 flex w-full max-w-md flex-col gap-6 rounded-lg border border-line bg-surface p-6 sm:mt-16 sm:p-8">
        <header className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight">
            {t('title')}
          </h1>
          <p className="text-pretty text-muted">{t('description')}</p>
        </header>
        {/* The whole form waits: sent without returnTo, it would lose the page. */}
        <Suspense fallback={<FormSkeleton />}>
          {searchParams.then(({ returnTo }) => (
            <SignInForm>
              <input
                type="hidden"
                name="returnTo"
                value={[returnTo].flat()[0] ?? ''}
              />
            </SignInForm>
          ))}
        </Suspense>
      </div>
    </PageFrame>
  );
}

function FormSkeleton() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-6">
      <Skeleton className="mt-7 h-11" />
      <Skeleton className="mt-7 h-11" />
      <Skeleton className="h-11 w-28" />
    </div>
  );
}
