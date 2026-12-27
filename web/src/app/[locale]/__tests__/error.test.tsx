import { fireEvent, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { describe, expect, it, vi } from 'vitest';
import en from '@/i18n/messages/en.json';
import ErrorPage from '../error';

function renderErrorPage(error: unknown, retry: () => void = vi.fn()) {
  render(
    <NextIntlClientProvider locale="en" messages={en}>
      <ErrorPage error={error} retry={retry} />
    </NextIntlClientProvider>,
  );
}

describe('Error page', () => {
  it('says that something went wrong without revealing the error message', () => {
    renderErrorPage(new Error('connection to db-primary refused'));

    expect(
      screen.getByRole('heading', { level: 1, name: 'Something went wrong' }),
    ).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent('db-primary');
  });

  it('retries once when the user clicks "Try again"', () => {
    const retry = vi.fn();
    renderErrorPage(new Error('connection to db-primary refused'), retry);

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(retry).toHaveBeenCalledTimes(1);
  });
});
