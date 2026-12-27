'use client';

import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/Button';
import type { IRemoveButtonProps } from './types';
import { useAskToRemove } from './useRemoval';

export function RemoveButton({ id, name }: IRemoveButtonProps) {
  const t = useTranslations('computers.remove');
  const askToRemove = useAskToRemove();

  return (
    <Button
      variant="quiet"
      aria-label={t('buttonLabel', { name })}
      onClick={() => askToRemove({ id, name })}
      className="-ml-4 text-sm"
    >
      {t('button')}
    </Button>
  );
}
