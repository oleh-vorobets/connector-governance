import { requireAdministrator } from '@/services/auth';
import { getComputers } from '@/services/computers';
import { getPolicy } from '@/services/policy';
import { ComputerListView } from './ComputerListView';
import type { IComputerListProps } from './types';

export async function ComputerList({ filter }: IComputerListProps) {
  await requireAdministrator();
  const [list, { publishedAt }] = await Promise.all([
    getComputers(filter),
    getPolicy(),
  ]);

  return (
    <ComputerListView
      list={list}
      filter={filter}
      publishedAt={publishedAt}
      now={new Date()}
    />
  );
}
