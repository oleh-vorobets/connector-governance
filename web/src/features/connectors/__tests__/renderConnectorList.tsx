import { useMemo } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { vi } from 'vitest';
import { publishChange as publishChangeAction } from '@/features/connectors/ConnectorList/actions';
import { ConnectorListView } from '@/features/connectors/ConnectorList/ConnectorListView';
import en from '@/i18n/messages/en.json';
import type { TConnector } from '@/services/policy';

vi.mock('@/features/connectors/ConnectorList/actions', () => ({
  publishChange: vi.fn(),
}));

vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  useSearchParams: function useSearchParams() {
    const { search } = window.location;
    return useMemo(() => new URLSearchParams(search), [search]);
  },
}));

export const publishChange = vi.mocked(publishChangeAction);
export const texts = en.connectors;

/** Not in alphabetical order, so a test notices when the order changes. */
export const connectors: TConnector[] = [
  {
    id: 'slack',
    name: 'Slack',
    publisher: 'Salesforce',
    category: 'Communication',
    summary: 'Search messages and channels',
    address: 'https://mcp.slack.com/mcp',
    approved: false,
    changedAt: null,
  },
  {
    id: 'figma',
    name: 'Figma',
    publisher: 'Figma, Inc.',
    category: 'Design',
    summary: 'Read design files',
    address: 'https://mcp.figma.com/mcp',
    approved: true,
    changedAt: '2026-12-01T09:00:00.000Z',
  },
  {
    id: 'jira',
    name: 'Jira',
    publisher: 'Atlassian',
    category: 'Planning',
    summary: 'Track work items',
    address: 'https://mcp.atlassian.com/v1/sse',
    approved: false,
    changedAt: '2026-11-20T09:00:00.000Z',
  },
];

/** The same connectors under a policy that approves only these ids. */
export const withApproved = (...ids: string[]) =>
  connectors.map((connector) => ({
    ...connector,
    approved: ids.includes(connector.id),
  }));

export function resetPage() {
  sessionStorage.clear();
  window.history.replaceState(null, '', '/en');
  publishChange.mockReset();
}

export function renderList(initial = connectors, initialVersion = 14) {
  const page = (list: TConnector[], policyVersion: number) => (
    <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
      <ConnectorListView connectors={list} policyVersion={policyVersion} />
    </NextIntlClientProvider>
  );
  const { rerender, unmount } = render(page(initial, initialVersion));
  return {
    unmount,
    /** What the page does when the server sends a newer policy. */
    receive: (list: TConnector[], policyVersion: number) =>
      rerender(page(list, policyVersion)),
  };
}

export const switchOf = (name: string) => screen.getByRole('switch', { name });
export const toggle = (name: string) => fireEvent.click(switchOf(name));

export function rowOf(name: string) {
  const row = switchOf(name).closest('tr');
  if (!row) throw new Error(`${name} is not in a table row`);
  return row;
}

export const shownConnectors = () =>
  connectors
    .map(({ name }) => name)
    .filter((name) => screen.queryByRole('switch', { name }));

export const searchBox = () =>
  screen.getByRole('searchbox', { name: 'Search connectors' });
export const searchFor = (value: string) =>
  fireEvent.change(searchBox(), { target: { value } });

export const filter = (name: 'All' | 'Approved' | 'Blocked') =>
  screen.getByRole('radio', { name });

/** Everything the page announces politely, as one text. */
export const announced = () =>
  screen
    .queryAllByRole('status')
    .map(({ textContent }) => textContent)
    .join(' | ');

export const button = (name: string) => screen.getByRole('button', { name });

/** Like a real click, it focuses the button first. */
export function press(name: string) {
  const target = button(name);
  target.focus();
  fireEvent.click(target);
}

export const dialog = () => screen.getByRole('dialog');

export async function pressPublish() {
  press('Publish');
  await act(() => Promise.resolve());
}
