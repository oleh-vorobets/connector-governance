'use client';

import { useLocale, useTranslations } from 'next-intl';
import { type SubmitEvent, useEffect, useRef, useTransition } from 'react';
import { Button } from '@/components/ui/Button';
import { SearchField } from '@/components/ui/SearchField';
import { getPathname, useRouter } from '@/i18n/navigation';
import type { IComputerFilter } from '@/services/computers';
import { computersHref } from '../../utils';

/** A plain GET form that also works before the page is interactive. */
export function ComputerSearch({ status, search = '' }: IComputerFilter) {
  const t = useTranslations('computers.search');
  const locale = useLocale();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);

  // A new key would do the same, but it would take the focus from the field.
  useEffect(() => {
    if (inputRef.current) inputRef.current.value = search;
  }, [search]);

  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    const typed = inputRef.current?.value.trim();
    startTransition(() =>
      router.push(computersHref({ status, search: typed })),
    );
  };

  return (
    <form
      role="search"
      action={getPathname({ locale, href: '/computers' })}
      onSubmit={submit}
      className="flex gap-2 max-sm:w-full"
    >
      {status && <input type="hidden" name="status" value={status} />}
      <SearchField
        ref={inputRef}
        label={t('label')}
        name="search"
        defaultValue={search}
        maxLength={255}
        className="min-w-0 flex-1 sm:w-64"
      />
      <Button type="submit" variant="secondary" pending={pending}>
        {t('submit')}
      </Button>
    </form>
  );
}
