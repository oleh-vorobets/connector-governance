import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';

export function NoMatch({ onClear }: { onClear: () => void }) {
  const t = useTranslations('connectors.empty');

  return (
    <EmptyState
      title={t('title')}
      action={
        <Button variant="secondary" onClick={onClear}>
          {t('clear')}
        </Button>
      }
    >
      {t('description')}
    </EmptyState>
  );
}
