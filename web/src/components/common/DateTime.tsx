import { useFormatter, useTimeZone, useTranslations } from 'next-intl';

export function DateTime({ value }: { value: string }) {
  const format = useFormatter();
  const date = new Date(value);

  return (
    <time
      dateTime={value}
      title={format.dateTime(date, { dateStyle: 'full', timeStyle: 'long' })}
      className="min-[22.5rem]:whitespace-nowrap"
    >
      {format.dateTime(date, { dateStyle: 'medium', timeStyle: 'short' })}
    </time>
  );
}

/** Stands once under a list, so each time in it can stay short. */
export function TimeZoneNote() {
  const t = useTranslations('dateTime');
  const timeZone = useTimeZone() ?? 'UTC';

  return (
    <p className="text-sm text-muted">{t('timeZoneNote', { timeZone })}</p>
  );
}
