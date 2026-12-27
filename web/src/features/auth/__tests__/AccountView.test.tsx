import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AccountView } from '@/features/auth/Account/AccountView';
import { signOut } from '@/features/auth/Account/actions';
import en from '@/i18n/messages/en.json';

vi.mock('@/features/auth/Account/actions', () => ({ signOut: vi.fn() }));

const DRAFT_KEY = 'connectors.draft';
const draft = '{"slack":{"wanted":true,"changedAt":null}}';

const renderAccount = () =>
  render(
    <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
      <AccountView email="admin@acme.test" />
    </NextIntlClientProvider>,
  );

beforeEach(() => {
  vi.mocked(signOut).mockReset().mockResolvedValue(undefined);
  sessionStorage.setItem(DRAFT_KEY, draft);
});

describe('AccountView', () => {
  it('removes the unpublished changes and signs out', async () => {
    renderAccount();

    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));

    await waitFor(() => expect(signOut).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(sessionStorage.getItem(DRAFT_KEY)).toBeNull());
  });

  it('keeps the unpublished changes without signing out', () => {
    const { unmount } = renderAccount();
    expect(sessionStorage.getItem(DRAFT_KEY)).toBe(draft);

    unmount();

    expect(sessionStorage.getItem(DRAFT_KEY)).toBe(draft);
    expect(signOut).not.toHaveBeenCalled();
  });
});
