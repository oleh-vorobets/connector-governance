import { render, screen, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import type { ComponentProps } from 'react';
import { vi } from 'vitest';
import { ComputerListView } from '@/features/computers/ComputerList/ComputerListView';
import en from '@/i18n/messages/en.json';
import type { TComputer } from '@/services/computers/types';
import { buildComputer, buildList } from './fixtures';

type TViewProps = ComponentProps<typeof ComputerListView>;

vi.mock('next/navigation', async (importOriginal) => {
  const router = { push: vi.fn(), replace: vi.fn(), refresh: vi.fn() };

  return {
    ...(await importOriginal<typeof import('next/navigation')>()),
    usePathname: () => '/en/computers',
    useRouter: () => router,
  };
});

vi.mock('@/features/computers/RemoveComputer/actions', () => ({
  removeComputer: vi.fn(),
}));

export const PUBLISHED_AT = '2026-03-08T16:30:00.000Z';
export const NOW = new Date('2026-03-10T12:00:00.000Z');

export function renderComputerList(changes: Partial<TViewProps> = {}) {
  const view = (current: Partial<TViewProps>) => (
    <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
      <ComputerListView
        list={buildList({ items: [buildComputer()] })}
        filter={{}}
        publishedAt={PUBLISHED_AT}
        now={NOW}
        {...current}
      />
    </NextIntlClientProvider>
  );
  const { rerender } = render(view(changes));

  return {
    renderAgain: (next: Partial<TViewProps>) =>
      rerender(view({ ...changes, ...next })),
  };
}

export function renderComputer(
  computer: Partial<TComputer>,
  changes: Partial<TViewProps> = {},
) {
  const item = buildComputer(computer);
  renderComputerList({ list: buildList({ items: [item] }), ...changes });
  return item;
}

export function rowOf(name: string) {
  return screen.getByRole('row', { name: new RegExp(name) });
}

export function cellOf(name: string, column: string) {
  const columns = screen
    .getAllByRole('columnheader')
    .map(({ textContent }) => textContent);
  const row = within(rowOf(name));
  const cells = [row.getByRole('rowheader'), ...row.getAllByRole('cell')];
  const cell = cells[columns.indexOf(column)];

  if (!cell) throw new Error(`No cell in the column "${column}"`);
  return cell;
}

/** Leaves out the column names that narrow screens repeat in every cell. */
export function textOf(element: HTMLElement) {
  const copy = element.cloneNode(true) as HTMLElement;
  copy.querySelectorAll('[aria-hidden="true"]').forEach((node) => {
    node.remove();
  });
  return copy.textContent;
}

export function timesIn(element: HTMLElement) {
  return [...element.querySelectorAll('time')].map((time) =>
    time.getAttribute('datetime'),
  );
}
