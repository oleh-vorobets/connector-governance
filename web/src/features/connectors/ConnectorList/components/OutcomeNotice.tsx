import { useTranslations } from 'next-intl';
import { Notice } from '@/components/ui/Notice';
import { Link } from '@/i18n/navigation';

interface IOutcomeNoticeProps {
  status: 'conflict' | 'rejected' | 'sessionEnded' | 'unavailable';
  hasChanges: boolean;
}

/** Why nothing was published, and what to do next. */
export function OutcomeNotice({ status, hasChanges }: IOutcomeNoticeProps) {
  const t = useTranslations('connectors.outcome');
  const isNothingLeft = status === 'conflict' && !hasChanges;

  return (
    <Notice
      title={t(`${status}.title`)}
      action={
        <>
          {status === 'conflict' && (
            <Link href="/history" className="link font-medium">
              {t('history')}
            </Link>
          )}
          {status === 'sessionEnded' && (
            <Link href="/login" className="link font-medium">
              {t('sessionEnded.signIn')}
            </Link>
          )}
        </>
      }
    >
      {isNothingLeft ? t('conflict.nothingLeft') : t(`${status}.description`)}
    </Notice>
  );
}
