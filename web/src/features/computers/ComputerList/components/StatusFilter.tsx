import { useTranslations } from 'next-intl';
import { StatusMark } from '@/components/ui/StatusMark';
import { Link } from '@/i18n/navigation';
import type { IComputerFilter, TComputerList } from '@/services/computers';
import { cn } from '@/utils/cn';
import { computersHref, countAll } from '../../utils';
import { PendingCount } from './PendingCount';

const statuses = ['failed', 'silent', 'outstanding', 'confirmed'] as const;

interface IStatusFilterProps {
  counts: TComputerList['counts'];
  filter: IComputerFilter;
}

export function StatusFilter({ counts, filter }: IStatusFilterProps) {
  const t = useTranslations('computers');
  const { search } = filter;
  const options = [
    { status: undefined, label: t('filter.all'), count: countAll(counts) },
    ...statuses.map((status) => ({
      status,
      label: t(`status.${status}`),
      count: counts[status],
    })),
  ];

  return (
    <nav aria-label={t('filter.label')} className="flex flex-wrap gap-2">
      {options.map(({ status, label, count }) => {
        const chosen = status === filter.status;
        return (
          <Link
            key={label}
            href={computersHref({ status, search })}
            aria-current={chosen ? 'true' : undefined}
            className={cn(
              'inline-flex min-h-10 items-center gap-2 rounded-md border px-3 transition-colors',
              chosen
                ? 'border-primary bg-primary-tint font-semibold text-primary'
                : 'border-line bg-surface hover:border-control',
            )}
          >
            {status && !chosen && <StatusMark status={status} />}
            {label} <PendingCount>{count}</PendingCount>
          </Link>
        );
      })}
    </nav>
  );
}
