import { useTranslations } from 'next-intl';
import { useEffect, useRef } from 'react';
import { StatusMark } from '@/components/ui/StatusMark';

/** Takes the focus: the button that published is gone. */
export function PublishedMessage({ version }: { version: number }) {
  const t = useTranslations('connectors.outcome');
  const ref = useRef<HTMLParagraphElement>(null);

  useEffect(() => ref.current?.focus(), []);

  return (
    <p
      ref={ref}
      tabIndex={-1}
      className="flex scroll-mt-40 items-start gap-3 rounded-lg bg-primary-tint px-4 py-3 font-medium outline-none"
    >
      <StatusMark status="confirmed" />
      {t('published', { version })}
    </p>
  );
}
