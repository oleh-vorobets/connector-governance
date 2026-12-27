import { useTranslations } from 'next-intl';
import { EmptyState } from '@/components/ui/EmptyState';
import { Link } from '@/i18n/navigation';
import { computersHref } from '../../utils';
import type { IComputerListProps } from '../types';

export function NoMatches({ filter }: IComputerListProps) {
  const t = useTranslations('computers.empty');
  const tStatus = useTranslations('computers.status');
  const { search } = filter;
  const status = filter.status && tStatus(filter.status);

  return (
    <EmptyState
      title={
        search
          ? t('searchTitle', { search })
          : t('statusTitle', { status: status ?? '' })
      }
      action={
        <Link href={computersHref()} className="link font-medium">
          {t('showAll')}
        </Link>
      }
    >
      {search && status && <p>{t('searchInStatus', { status })}</p>}
      <p>{search ? t('searchDescription') : t('statusDescription')}</p>
    </EmptyState>
  );
}
