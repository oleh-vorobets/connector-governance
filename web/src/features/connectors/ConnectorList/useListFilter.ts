import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import type { IConnectorRow, TStateFilter } from './types';
import { matches, readStateFilter } from './utils';

function writeParameter(name: string, value: string) {
  const url = new URL(window.location.href);
  if (value) url.searchParams.set(name, value);
  else url.searchParams.delete(name);
  window.history.replaceState(null, '', url);
}

/** Kept in state, because the router updates the address too late for typing. */
export function useListFilter(rows: IConnectorRow[]) {
  const parameters = useSearchParams();
  const [search, setSearch] = useState(parameters.get('search') ?? '');
  const [state, setState] = useState(readStateFilter(parameters.get('status')));

  const changeSearch = (value: string) => {
    setSearch(value);
    writeParameter('search', value.trim());
  };
  const changeState = (value: TStateFilter) => {
    setState(value);
    writeParameter('status', value === 'all' ? '' : value);
  };

  return {
    search,
    state,
    shown: rows.filter((row) => matches(row, search, state)),
    changeSearch,
    changeState,
    clear: () => {
      changeSearch('');
      changeState('all');
    },
  };
}
