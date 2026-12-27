import { useTranslations } from 'next-intl';
import { Fragment } from 'react';
import { DateTime } from '@/components/common/DateTime';
import { Switch } from '@/components/ui/Switch';
import { Table, TableCell, TableRow } from '@/components/ui/Table';
import type { IConnectorRow } from '../types';
import { withoutProtocol } from '../utils';

const stateKey = ({ wanted, approved }: IConnectorRow) => {
  if (wanted === approved) return wanted ? 'approved' : 'blocked';
  return wanted ? 'review.approve' : 'review.block';
};

const toneOf = ({ wanted, approved }: IConnectorRow) =>
  wanted === approved ? 'plain' : 'pending';

interface IConnectorTableProps {
  rows: IConnectorRow[];
  onToggle: (id: string) => void;
}

export function ConnectorTable({ rows, onToggle }: IConnectorTableProps) {
  const t = useTranslations('connectors');
  const columns = {
    name: t('table.name'),
    address: t('table.address'),
    publisher: t('table.publisher'),
    state: t('table.state'),
    changed: t('table.changed'),
  };

  return (
    <Table label={t('table.label')} columns={Object.values(columns)}>
      {rows.map((row) => (
        <TableRow key={row.id} tone={toneOf(row)}>
          <TableCell rowHeader label={columns.name}>
            <span className="block font-semibold">{row.name}</span>
            {/* The catalog has English summaries only. */}
            <span
              lang="en"
              className="block max-w-sm text-sm font-normal text-muted"
            >
              {row.summary}
            </span>
          </TableCell>
          <TableCell label={columns.address} className="break-words">
            <Address value={withoutProtocol(row.address)} />
          </TableCell>
          <TableCell label={columns.publisher}>{row.publisher}</TableCell>
          <TableCell
            label={columns.state}
            className="max-lg:-order-1 max-lg:items-start max-lg:[&_button]:-my-1 max-lg:[&>span]:leading-6 lg:w-72 xl:w-90"
          >
            <span className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <Switch
                label={row.name}
                checked={row.wanted}
                onChange={() => onToggle(row.id)}
                stateText={t(stateKey(row))}
              />
              {row.wanted !== row.approved && (
                <span className="rounded-full bg-pending px-2.5 text-sm font-semibold">
                  {t('unpublished')}
                </span>
              )}
            </span>
          </TableCell>
          <TableCell label={columns.changed} className="lg:whitespace-nowrap">
            {row.changedAt ? (
              <DateTime value={row.changedAt} />
            ) : (
              <span className="text-muted">{t('table.never')}</span>
            )}
          </TableCell>
        </TableRow>
      ))}
    </Table>
  );
}

/** A long address breaks before a dot or after a slash, not inside a word. */
function Address({ value }: { value: string }) {
  return value.split(/(?<=\/)|(?=\.)/).map((part, index) => (
    <Fragment key={index}>
      {index > 0 && <wbr />}
      {part}
    </Fragment>
  ));
}
