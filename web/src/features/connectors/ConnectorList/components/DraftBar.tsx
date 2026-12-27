import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/Button';
import type { TOutcome } from '../types';
import { OutcomeNotice } from './OutcomeNotice';
import { SupersededNotice } from './SupersededNotice';

interface IDraftBarProps {
  count: number;
  outcome?: TOutcome;
  onReview: () => void;
  onDiscard: () => void;
}

export function DraftBar({
  count,
  outcome,
  onReview,
  onDiscard,
}: IDraftBarProps) {
  const t = useTranslations('connectors.draft');
  const hasChanges = count > 0;

  // Always on the page: a live region is announced only if it was there before.
  return (
    <div className="sticky bottom-0 z-10 flex flex-col gap-2 pb-3">
      {(outcome?.status === 'conflict' || outcome?.status === 'rejected') && (
        <OutcomeNotice status={outcome.status} hasChanges={hasChanges} />
      )}
      {outcome?.status === 'superseded' && (
        <SupersededNotice names={outcome.names} />
      )}
      <div
        {...(hasChanges && {
          role: 'region',
          'aria-label': t('label'),
          className:
            'flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-line bg-surface px-4 py-3 shadow-float',
        })}
      >
        <p
          role="status"
          className={hasChanges ? 'mr-auto font-semibold' : 'sr-only'}
        >
          {hasChanges && t('count', { count })}
          {!hasChanges && outcome?.status === 'discarded' && t('discarded')}
        </p>
        {hasChanges && (
          <>
            <Button
              variant="quiet"
              onClick={onDiscard}
              className="max-sm:-mr-4 max-sm:text-sm"
            >
              {t('discard')}
            </Button>
            <Button onClick={onReview} className="max-sm:w-full">
              {t('review')}
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
