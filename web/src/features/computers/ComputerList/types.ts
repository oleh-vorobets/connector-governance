import type { IComputerFilter, TComputerList } from '@/services/computers';

export interface IComputerListProps {
  filter: IComputerFilter;
}

export interface IComputerListViewProps extends IComputerListProps {
  list: TComputerList;
  /** When the current policy was published, `null` before the first one. */
  publishedAt: string | null;
  now: Date;
}
