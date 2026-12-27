import { useTranslations } from 'next-intl';
import { DateTime } from '@/components/common/DateTime';
import { Table, TableCell, TableRow } from '@/components/ui/Table';
import { RemoveButton } from '../../RemoveComputer';
import type { IComputerListViewProps } from '../types';
import { LastCheckIn } from './LastCheckIn';
import { StatusDetails } from './StatusDetails';

type TComputerTableProps = Omit<IComputerListViewProps, 'filter'>;

export function ComputerTable({ list, publishedAt, now }: TComputerTableProps) {
  const t = useTranslations('computers.table');
  const platform = useTranslations('computers.platform');
  const { policyVersion } = list;
  const columns = [
    t('computer'),
    t('status'),
    t('published'),
    t('confirmed'),
    t('lastCheckIn'),
    t('actions'),
  ];

  return (
    <Table label={t('label')} columns={columns}>
      {list.items.map((computer) => {
        // For an older version `confirmedAt` is not about the current policy.
        const signed =
          computer.appliedVersion === policyVersion && computer.confirmedAt;

        return (
          <TableRow key={computer.id}>
            <TableCell label={t('computer')} rowHeader>
              <span className="block font-semibold break-words">
                {computer.name}
              </span>{' '}
              <span className="block text-sm font-normal text-muted">
                {platform(computer.platform)}
              </span>
            </TableCell>
            <TableCell label={t('status')}>
              <StatusDetails
                computer={computer}
                policyVersion={policyVersion}
              />
            </TableCell>
            <TableCell label={t('published')}>
              {publishedAt ? (
                <DateTime value={publishedAt} />
              ) : (
                t('notPublished')
              )}
            </TableCell>
            <TableCell label={t('confirmed')} outstanding={!signed}>
              {signed ? (
                <DateTime value={signed} />
              ) : (
                <span className="font-medium">{t('notConfirmed')}</span>
              )}
            </TableCell>
            <TableCell label={t('lastCheckIn')}>
              <LastCheckIn value={computer.lastCheckInAt} now={now} />
            </TableCell>
            <TableCell label={t('actions')}>
              <RemoveButton id={computer.id} name={computer.name} />
            </TableCell>
          </TableRow>
        );
      })}
    </Table>
  );
}
