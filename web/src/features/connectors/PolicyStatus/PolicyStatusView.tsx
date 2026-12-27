import { useTranslations } from 'next-intl';
import { Fragment } from 'react';
import { CoverageStrip } from '@/components/ui/CoverageStrip';
import { Highlight } from '@/components/ui/Highlight';
import { Link } from '@/i18n/navigation';
import type { IPolicyStatusViewProps } from './types';

const unconfirmedKinds = ['outstanding', 'failed', 'silent'] as const;

export function PolicyStatusView({ data }: IPolicyStatusViewProps) {
  const t = useTranslations('connectors.policy');
  if (!data) return <p>{t('unavailable')}</p>;

  const { policyVersion: version, counts } = data;
  const { confirmed } = counts;
  const unconfirmed = counts.outstanding + counts.failed + counts.silent;
  const total = confirmed + unconfirmed;
  const isPublished = version > 0;
  const kinds = unconfirmedKinds
    .filter((kind) => counts[kind] > 0)
    .map((kind) => t(kind, { count: counts[kind] }));

  if (total === 0) {
    return (
      <p>
        {isPublished ? t('published', { version }) : t('nothingPublished')}{' '}
        {t('noComputers')}
      </p>
    );
  }

  return (
    <>
      <p>
        {!isPublished && <>{t('nothingPublished')} </>}
        {!isPublished && t('blockedByDefault', { confirmed, total })}
        {isPublished &&
          (unconfirmed > 0
            ? t('inForce', { version, confirmed, total })
            : t('inForceEverywhere', { version, total }))}
        {unconfirmed > 0 && (
          <>
            {' '}
            <Highlight>
              <Link href="/computers">
                {t('attention', { count: unconfirmed })}
              </Link>
            </Highlight>
            :{' '}
            {kinds.map((kind, index) => (
              <Fragment key={kind}>
                {index > 0 && ', '}
                <span className="whitespace-nowrap">{kind}</span>
              </Fragment>
            ))}
            .
          </>
        )}
      </p>
      <CoverageStrip counts={counts} />
    </>
  );
}
