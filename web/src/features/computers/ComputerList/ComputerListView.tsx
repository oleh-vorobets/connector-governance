import { useTranslations } from 'next-intl';
import { TimeZoneNote } from '@/components/common/DateTime';
import { EmptyState } from '@/components/ui/EmptyState';
import { ComputerRemoval } from '../RemoveComputer';
import { countAll } from '../utils';
import { ComputerSearch } from './components/ComputerSearch';
import { ComputerTable } from './components/ComputerTable';
import { LimitNote } from './components/LimitNote';
import { NoMatches } from './components/NoMatches';
import { StatusFilter } from './components/StatusFilter';
import type { IComputerListViewProps } from './types';

export function ComputerListView(props: IComputerListViewProps) {
  const t = useTranslations('computers.empty');
  const { list, filter } = props;

  return (
    <ComputerRemoval>
      {countAll(list.counts) === 0 ? (
        <EmptyState title={t('title')}>{t('description')}</EmptyState>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4">
            <StatusFilter counts={list.counts} filter={filter} />
            <ComputerSearch status={filter.status} search={filter.search} />
          </div>
          {list.items.length === 0 ? (
            <NoMatches filter={filter} />
          ) : (
            <>
              <LimitNote list={list} filter={filter} />
              <ComputerTable {...props} />
              <TimeZoneNote />
            </>
          )}
        </div>
      )}
    </ComputerRemoval>
  );
}
