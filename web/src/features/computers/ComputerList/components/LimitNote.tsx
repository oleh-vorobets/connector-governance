import { useTranslations } from 'next-intl';
import { countAll } from '../../utils';
import type { IComputerListViewProps } from '../types';

const MAX_ITEMS = 200;

type TLimitNoteProps = Pick<IComputerListViewProps, 'list' | 'filter'>;

/** The API counts computers by status, but not the matches of a search. */
export function LimitNote({ list, filter }: TLimitNoteProps) {
  const t = useTranslations('computers.limited');
  const { counts, items } = list;
  const shown = items.length;
  const total = filter.status ? counts[filter.status] : countAll(counts);

  if (shown < MAX_ITEMS || total <= shown) return null;

  return (
    <p>
      {filter.search ? t('matches', { shown }) : t('known', { shown, total })}
    </p>
  );
}
