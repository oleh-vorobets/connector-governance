import { render, screen, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { describe, expect, it, vi } from 'vitest';
import { PolicyHistoryView } from '@/features/history/PolicyHistory/PolicyHistoryView';
import en from '@/i18n/messages/en.json';
import type { THistoryEntry } from '@/services/history/types';

vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  usePathname: () => '/en/history',
}));

const LIMITED = 'Only the latest 100 versions are shown.';
const slack = { id: 'slack', name: 'Slack' };
const figma = { id: 'figma', name: 'Figma' };
const notion = { id: 'notion', name: 'Notion' };

function buildEntry(changes: Partial<THistoryEntry> = {}): THistoryEntry {
  return {
    version: 1,
    publishedAt: '2026-03-08T16:30:00.000Z',
    publishedBy: 'admin@acme.test',
    approved: [slack],
    blocked: [],
    ...changes,
  };
}

function buildEntries(newest: number, amount: number) {
  return Array.from({ length: amount }, (_, index) =>
    buildEntry({ version: newest - index }),
  );
}

function renderHistory(entries: THistoryEntry[]) {
  render(
    <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
      <PolicyHistoryView entries={entries} />
    </NextIntlClientProvider>,
  );
}

/** The cells after the row header: published, published by, approved, blocked. */
function cellsOf(version: number) {
  const row = screen.getByRole('rowheader', {
    name: new RegExp(`\\b${version}\\b`),
  }).parentElement!;
  const [published, publishedBy, approved, blocked] =
    within(row).getAllByRole('cell');
  return { published, publishedBy, approved, blocked };
}

function connectorsIn(cell: HTMLElement) {
  return within(cell)
    .queryAllByRole('listitem')
    .map(({ textContent }) => textContent);
}

describe('PolicyHistoryView', () => {
  it('is a named table with one column per fact', () => {
    renderHistory([buildEntry()]);

    const table = screen.getByRole('table', { name: 'Published policies' });
    const columns = within(table)
      .getAllByRole('columnheader')
      .map(({ textContent }) => textContent);
    expect(columns).toEqual([
      'Version',
      'Published',
      'Published by',
      'Approved',
      'Blocked',
    ]);
  });

  it('keeps the order it receives', () => {
    renderHistory([
      buildEntry({ version: 12 }),
      buildEntry({ version: 14 }),
      buildEntry({ version: 13 }),
    ]);

    const headers = screen.getAllByRole('rowheader');
    expect(headers).toHaveLength(3);
    ['12', '14', '13'].forEach((version, index) =>
      expect(headers[index]).toHaveTextContent(version),
    );
  });

  it('shows when, by whom, and what each version changed', () => {
    renderHistory([
      buildEntry({
        version: 14,
        publishedAt: '2026-03-10T09:05:00.000Z',
        publishedBy: 'olena@acme.test',
        approved: [slack, figma],
        blocked: [notion],
      }),
      buildEntry({
        version: 13,
        publishedAt: '2026-03-01T10:00:00.000Z',
        publishedBy: 'taras@acme.test',
      }),
    ]);

    const newest = cellsOf(14);
    expect(newest.published.querySelector('time')).toHaveAttribute(
      'datetime',
      '2026-03-10T09:05:00.000Z',
    );
    expect(newest.publishedBy).toHaveTextContent('olena@acme.test');
    expect(connectorsIn(newest.approved)).toEqual(['Slack', 'Figma']);
    expect(connectorsIn(newest.blocked)).toEqual(['Notion']);

    const older = cellsOf(13);
    expect(older.published.querySelector('time')).toHaveAttribute(
      'datetime',
      '2026-03-01T10:00:00.000Z',
    );
    expect(older.publishedBy).toHaveTextContent('taras@acme.test');
  });

  it.each([
    { empty: 'approved', filled: 'blocked' },
    { empty: 'blocked', filled: 'approved' },
  ] as const)('says "None" when nothing was $empty', ({ empty, filled }) => {
    renderHistory([buildEntry({ [empty]: [], [filled]: [figma] })]);

    const cells = cellsOf(1);
    expect(within(cells[empty]).getByText('None')).toBeVisible();
    expect(connectorsIn(cells[filled])).toEqual(['Figma']);
    expect(within(cells[filled]).queryByText('None')).not.toBeInTheDocument();
  });

  it('leads to the connectors when nothing is published yet', () => {
    renderHistory([]);

    expect(
      screen.getByRole('heading', { name: 'Nothing published yet' }),
    ).toBeVisible();
    expect(
      screen.getByRole('link', { name: 'Go to Connectors' }),
    ).toHaveAttribute('href', '/en');
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('says that older versions are left out', () => {
    renderHistory(buildEntries(140, 100));

    expect(screen.getByText(LIMITED)).toBeVisible();
  });

  it('mentions no limit when the first version is shown', () => {
    renderHistory(buildEntries(100, 100));

    expect(screen.getAllByRole('rowheader')).toHaveLength(100);
    expect(screen.queryByText(LIMITED)).not.toBeInTheDocument();
  });
});
