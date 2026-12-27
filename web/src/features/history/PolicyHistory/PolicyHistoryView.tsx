import { useTranslations } from 'next-intl';
import { DateTime, TimeZoneNote } from '@/components/common/DateTime';
import { EmptyState } from '@/components/ui/EmptyState';
import { Table, TableCell, TableRow } from '@/components/ui/Table';
import { Link } from '@/i18n/navigation';
import type { THistoryEntry } from '@/services/history';
import { ChangedConnectors } from './components/ChangedConnectors';

export function PolicyHistoryView({ entries }: { entries: THistoryEntry[] }) {
  const t = useTranslations('history');

  if (entries.length === 0) {
    return (
      <EmptyState
        title={t('empty.title')}
        action={
          <Link href="/" className="link font-medium">
            {t('empty.action')}
          </Link>
        }
      >
        {t('empty.description')}
      </EmptyState>
    );
  }

  const incomplete = entries.every(({ version }) => version > 1);
  const columns = [
    t('table.version'),
    t('table.published'),
    t('table.publishedBy'),
    t('table.approved'),
    t('table.blocked'),
  ];

  return (
    <div className="flex flex-col gap-4">
      <Table label={t('table.label')} columns={columns}>
        {entries.map((entry) => (
          <TableRow key={entry.version}>
            <TableCell label={t('table.version')} rowHeader>
              <span className="lg:hidden">{t('table.version')}</span>{' '}
              <span className="font-bold lg:text-xl">{entry.version}</span>
            </TableCell>
            <TableCell label={t('table.published')}>
              <DateTime value={entry.publishedAt} />
            </TableCell>
            <TableCell label={t('table.publishedBy')}>
              <Publisher email={entry.publishedBy} />
            </TableCell>
            <TableCell label={t('table.approved')}>
              <ChangedConnectors
                change="approved"
                connectors={entry.approved}
              />
            </TableCell>
            <TableCell label={t('table.blocked')}>
              <ChangedConnectors change="blocked" connectors={entry.blocked} />
            </TableCell>
          </TableRow>
        ))}
      </Table>
      {incomplete && <p>{t('limited', { shown: entries.length })}</p>}
      <TimeZoneNote />
    </div>
  );
}

/** A long email breaks before its domain. */
function Publisher({ email }: { email: string }) {
  const domainStart = email.lastIndexOf('@');

  return (
    <span className="break-words">
      {email.slice(0, domainStart)}
      <wbr />
      {email.slice(domainStart)}
    </span>
  );
}
