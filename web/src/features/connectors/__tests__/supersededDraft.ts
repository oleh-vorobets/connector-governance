import { screen, waitFor, within } from '@testing-library/react';
import { expect } from 'vitest';
import { connectors } from './renderConnectorList';

export const DRAFT_KEY = 'connectors.draft';
const droppedText = (names: string) =>
  `Your unpublished changes to these connectors were dropped, because someone else has changed them since: ${names}. Check the list and choose again if you still need them.`;

/** A newer list in which someone else has changed these connectors. */
export const changedSince = (...ids: string[]) =>
  connectors.map((connector) =>
    ids.includes(connector.id)
      ? { ...connector, changedAt: '2026-12-20T09:00:00.000Z' }
      : connector,
  );

export const storedDraft = () =>
  JSON.parse(sessionStorage.getItem(DRAFT_KEY) ?? '{}') as unknown;

export function expectNoChanges() {
  expect(screen.queryByText('Not published')).not.toBeInTheDocument();
  expect(screen.queryByText(/unpublished change$/)).not.toBeInTheDocument();
  expect(storedDraft()).toEqual({});
}

export async function expectDropped(names: string) {
  await waitFor(() =>
    expect(screen.getByRole('alert')).toHaveTextContent(droppedText(names)),
  );
  const alert = screen.getByRole('alert');
  expect(alert).toHaveTextContent('Someone else published a new version');
  expect(
    within(alert).getByRole('link', { name: 'See what changed' }),
  ).toHaveAttribute('href', '/en/history');
}
