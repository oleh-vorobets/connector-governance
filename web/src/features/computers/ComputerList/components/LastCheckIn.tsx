import { useFormatter, useTranslations } from 'next-intl';
import { DateTime } from '@/components/common/DateTime';

interface ILastCheckInProps {
  value: string | null;
  now: Date;
}

export function LastCheckIn({ value, now }: ILastCheckInProps) {
  const t = useTranslations('computers.table');
  const format = useFormatter();

  if (!value) return t('neverCheckedIn');

  // The clock of the API may be slightly ahead of this server's.
  const past = new Date(Math.min(Date.parse(value), now.getTime()));

  return (
    <>
      <span className="block">{format.relativeTime(past, now)}</span>{' '}
      <span className="block text-sm text-muted">
        <DateTime value={value} />
      </span>
    </>
  );
}
