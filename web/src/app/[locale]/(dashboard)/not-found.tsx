import type { Metadata } from 'next';
import { useTranslations } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { PageHeader } from '@/components/common/PageHeader';
import { Link } from '@/i18n/navigation';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('notFound');
  return { title: t('title') };
}

export default function NotFound() {
  const t = useTranslations('notFound');

  return (
    <PageHeader
      title={t('title')}
      action={
        <Link
          href="/"
          className="inline-flex min-h-10 items-center rounded-md bg-primary px-4 font-semibold text-on-primary transition-colors hover:bg-primary-hover"
        >
          {t('backHome')}
        </Link>
      }
    >
      <p>{t('description')}</p>
    </PageHeader>
  );
}
