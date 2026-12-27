import { useTranslations } from 'next-intl';
import { Icon } from '@/components/ui/Icon';
import type { THistoryEntry } from '@/services/history';
import { cn } from '@/utils/cn';

interface IChangedConnectorsProps {
  change: 'approved' | 'blocked';
  connectors: THistoryEntry['approved'];
}

export function ChangedConnectors({
  change,
  connectors,
}: IChangedConnectorsProps) {
  const t = useTranslations('history.table');

  if (connectors.length === 0) {
    return <span className="text-muted">{t('none')}</span>;
  }

  return (
    <div className="flex items-baseline gap-1.5">
      <Icon
        name={change}
        className={cn(
          'mt-0.5 self-start',
          change === 'approved' ? 'text-primary' : 'text-muted',
        )}
      />
      <ul className="flex flex-wrap gap-x-1">
        {connectors.map(({ id, name }) => (
          <li key={id} className="not-last:after:content-[',']">
            {name}
          </li>
        ))}
      </ul>
    </div>
  );
}
