import { useTranslations } from 'next-intl';
import type { RefObject } from 'react';
import { FilterGroup } from '@/components/ui/FilterGroup';
import { SearchField } from '@/components/ui/SearchField';
import type { TStateFilter } from '../types';

interface IListToolbarProps {
  searchRef: RefObject<HTMLInputElement | null>;
  search: string;
  state: TStateFilter;
  shown: number;
  total: number;
  onSearch: (search: string) => void;
  onState: (state: TStateFilter) => void;
}

const states: TStateFilter[] = ['all', 'approved', 'blocked'];

export function ListToolbar({
  searchRef,
  search,
  state,
  shown,
  total,
  onSearch,
  onState,
}: IListToolbarProps) {
  const t = useTranslations('connectors');

  return (
    <div className="flex flex-wrap items-center gap-3">
      <SearchField
        ref={searchRef}
        label={t('search')}
        value={search}
        onChange={(event) => onSearch(event.target.value)}
        className="w-full sm:w-72"
      />
      <FilterGroup
        label={t('filter.label')}
        options={states.map((value) => ({
          value,
          label: t(`filter.${value}`),
        }))}
        value={state}
        onChange={onState}
      />
      <p role="status" className="text-sm text-muted sm:ml-auto">
        {t('results', { shown, total })}
      </p>
    </div>
  );
}
