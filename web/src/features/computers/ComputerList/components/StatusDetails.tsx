import { useTranslations } from 'next-intl';
import { DateTime } from '@/components/common/DateTime';
import { StatusLabel } from '@/components/ui/StatusLabel';
import type { TComputer } from '@/services/computers';

interface IStatusDetailsProps {
  computer: Pick<TComputer, 'status' | 'appliedVersion' | 'restoredAt'>;
  policyVersion: number;
}

/** The status, what it means for this computer, and whether files were changed. */
export function StatusDetails({
  computer,
  policyVersion,
}: IStatusDetailsProps) {
  const t = useTranslations('computers');
  const { status, restoredAt } = computer;
  const explanation = useExplanation(computer, policyVersion);

  return (
    <div className="flex max-w-72 flex-col items-start gap-1">
      <StatusLabel status={status}>{t(`status.${status}`)}</StatusLabel>
      {explanation && <p className="text-sm text-muted">{explanation}</p>}
      {restoredAt && (
        <div className="text-sm">
          <StatusLabel status="restored">{t('detail.restored')}</StatusLabel>
          <p className="text-muted">
            <DateTime value={restoredAt} />
          </p>
        </div>
      )}
    </div>
  );
}

function useExplanation(
  { status, appliedVersion: version }: IStatusDetailsProps['computer'],
  policyVersion: number,
) {
  const t = useTranslations('computers.detail');

  if (status === 'confirmed') return null;
  if (status === 'silent') {
    if (version === policyVersion) return t('silent');
    const last =
      version === null ? t('lastReportedNone') : t('lastReported', { version });
    return `${t('silent')} ${last}`;
  }
  return version === null ? t(`${status}None`) : t(status, { version });
}
