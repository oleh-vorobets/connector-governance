import { useTranslations } from 'next-intl';
import { CoverageStrip } from '@/components/ui/CoverageStrip';
import { Highlight } from '@/components/ui/Highlight';
import type { TComputerList } from '@/services/computers';
import { countAll } from '../utils';

type TComputersSummaryViewProps = Pick<
  TComputerList,
  'policyVersion' | 'counts'
>;

export function ComputersSummaryView({
  policyVersion: version,
  counts,
}: TComputersSummaryViewProps) {
  const t = useTranslations('computers.summary');
  const total = countAll(counts);
  const { confirmed } = counts;
  const attention = total - confirmed;

  if (version > 0 && total === 0) return null;

  return (
    <>
      <p>
        {version === 0 && t('unpublished')}
        {version > 0 &&
          (attention === 0
            ? t('allConfirmed', { version, total })
            : t('confirmed', { version, confirmed, total }))}
        {attention > 0 && (
          <>
            {' '}
            <Highlight>{t('attention', { count: attention })}</Highlight>
          </>
        )}
      </p>
      <CoverageStrip counts={counts} />
    </>
  );
}
