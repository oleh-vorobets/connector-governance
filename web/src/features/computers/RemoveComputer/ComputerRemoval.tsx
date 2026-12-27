'use client';

import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { StatusMark } from '@/components/ui/StatusMark';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Notice } from '@/components/ui/Notice';
import { RemovalContext, useRemoval } from './useRemoval';

/** Holds the dialog and the message for every `RemoveButton` inside it. */
export function ComputerRemoval({ children }: { children: ReactNode }) {
  const t = useTranslations('computers.remove');
  const { computer, open, result, pending, messageRef, ask, confirm, cancel } =
    useRemoval();
  const name = computer?.name ?? '';

  return (
    <RemovalContext value={ask}>
      <div>
        <p
          ref={messageRef}
          role="status"
          tabIndex={-1}
          className="flex w-fit items-center gap-2 font-semibold not-empty:mb-4"
        >
          {result === 'removed' && (
            <>
              <StatusMark status="confirmed" />
              {t('done', { name })}
            </>
          )}
        </p>
        {children}
      </div>
      <ConfirmDialog
        open={open}
        title={t('title', { name })}
        confirmLabel={t('confirm')}
        cancelLabel={t('cancel')}
        onConfirm={confirm}
        onCancel={cancel}
        pending={pending}
        variant="danger"
      >
        <div className="flex flex-col gap-3">
          <p>{t('description')}</p>
          <p>{t('comesBack')}</p>
          {result === 'unavailable' && <Notice>{t('unavailable')}</Notice>}
        </div>
      </ConfirmDialog>
    </RemovalContext>
  );
}
