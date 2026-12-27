import type { IComputerFilter, TComputerList } from '@/services/computers';

export const countAll = (counts: TComputerList['counts']) =>
  Object.values(counts).reduce((sum, count) => sum + count, 0);

export function computersHref({ status, search }: IComputerFilter = {}) {
  const query = new URLSearchParams({
    ...(status && { status }),
    ...(search && { search }),
  });
  return query.size > 0 ? `/computers?${query}` : '/computers';
}
