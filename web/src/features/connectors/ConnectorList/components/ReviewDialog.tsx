import { useTranslations } from 'next-intl';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import type { IConnectorRow, TOutcome } from '../types';
import { ChangeGroup } from './ChangeGroup';
import { OutcomeNotice } from './OutcomeNotice';

interface IReviewDialogProps {
  open: boolean;
  pending: boolean;
  changes: IConnectorRow[];
  outcome?: TOutcome;
  onPublish: () => void;
  onClose: () => void;
}

export function ReviewDialog({
  open,
  pending,
  changes,
  outcome,
  onPublish,
  onClose,
}: IReviewDialogProps) {
  const t = useTranslations('connectors.review');
  const approve = changes.filter(({ wanted }) => wanted);
  const block = changes.filter(({ wanted }) => !wanted);

  return (
    <ConfirmDialog
      open={open}
      title={t('title', { count: changes.length })}
      confirmLabel={t('publish')}
      cancelLabel={t('cancel')}
      pending={pending}
      onConfirm={onPublish}
      onCancel={onClose}
    >
      <div className="flex flex-col gap-5">
        <p>{t('scope')}</p>
        {approve.length > 0 && (
          <ChangeGroup
            status="approved"
            title={t('approve')}
            connectors={approve}
          />
        )}
        {block.length > 0 && (
          <ChangeGroup status="blocked" title={t('block')} connectors={block}>
            {t('openChats')}
          </ChangeGroup>
        )}
        {(outcome?.status === 'sessionEnded' ||
          outcome?.status === 'unavailable') && (
          <OutcomeNotice status={outcome.status} hasChanges />
        )}
      </div>
    </ConfirmDialog>
  );
}
