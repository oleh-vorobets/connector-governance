import { useFormatter, useTranslations } from 'next-intl';
import { Notice } from '@/components/ui/Notice';
import { Link } from '@/i18n/navigation';

/** Which choices were dropped because someone else decided meanwhile. */
export function SupersededNotice({ names }: { names: string[] }) {
  const t = useTranslations('connectors.outcome');
  const format = useFormatter();

  return (
    <Notice
      title={t('conflict.title')}
      action={
        <Link href="/history" className="link font-medium">
          {t('history')}
        </Link>
      }
    >
      {t('superseded', { names: format.list(names) })}
    </Notice>
  );
}
