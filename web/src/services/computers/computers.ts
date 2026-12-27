import 'server-only';
import { cache } from 'react';
import { userApi } from '@/lib/api';
import type { IComputerFilter, TComputerList } from './types';

/** Asked once per request for the same filter. */
const readComputers = cache((query: string) =>
  userApi.get<TComputerList>(query ? `computers?${query}` : 'computers'),
);

/** At most 200 computers, those needing attention first. Counts ignore the filter. */
export function getComputers({ status, search }: IComputerFilter = {}) {
  const query = new URLSearchParams({
    ...(status && { status }),
    ...(search && { search }),
  });
  return readComputers(query.toString());
}

export const removeComputer = (id: string) =>
  userApi.delete(`computers/${encodeURIComponent(id)}`);
