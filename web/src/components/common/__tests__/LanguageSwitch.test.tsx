import { use } from 'react';
import { act, render, screen, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageSwitch } from '@/components/common/LanguageSwitch';

const browser = vi.hoisted(
  (): { pathname: string; search: string | Promise<string> } => ({
    pathname: '/en',
    search: '',
  }),
);

vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  usePathname: () => browser.pathname,
  useSearchParams: () =>
    new URLSearchParams(
      typeof browser.search === 'string' ? browser.search : use(browser.search),
    ),
}));

function renderAt(
  locale: 'en' | 'uk',
  pathname: string,
  search: string | Promise<string> = '',
) {
  browser.pathname = pathname;
  browser.search = search;
  render(
    <NextIntlClientProvider locale={locale} messages={{}}>
      <LanguageSwitch label="Language" />
    </NextIntlClientProvider>,
  );
}

const link = (name: string) => screen.getByRole('link', { name });

beforeEach(() => {
  browser.search = '';
});

describe('LanguageSwitch', () => {
  it('groups one link per language under its label', () => {
    renderAt('en', '/en/computers');

    const group = screen.getByRole('group', { name: 'Language' });
    const names = within(group)
      .getAllByRole('link')
      .map(({ textContent }) => textContent);
    expect(names).toHaveLength(2);
    expect(names).toEqual(expect.arrayContaining(['English', 'Українська']));
  });

  it.each([
    {
      page: 'a page with a query',
      path: '/computers',
      search: '?status=silent',
    },
    { page: 'a page without a query', path: '/computers', search: '' },
    { page: 'a nested page', path: '/computers/abc', search: '' },
    { page: 'the home page', path: '', search: '' },
    {
      page: 'a query with repeated and encoded values',
      path: '/connectors',
      search: '?q=R%26D&id=slack&id=figma',
    },
  ])('links to $page in both languages', ({ path, search }) => {
    renderAt('en', `/en${path}`, search);

    expect(link('English')).toHaveAttribute('href', `/en${path}${search}`);
    expect(link('Українська')).toHaveAttribute('href', `/uk${path}${search}`);
  });

  it('links to the same page from the Ukrainian version', () => {
    renderAt('uk', '/uk/computers', '?status=silent');

    expect(link('English')).toHaveAttribute(
      'href',
      '/en/computers?status=silent',
    );
    expect(link('Українська')).toHaveAttribute(
      'href',
      '/uk/computers?status=silent',
    );
  });

  it.each([
    { locale: 'en', current: 'English', other: 'Українська' },
    { locale: 'uk', current: 'Українська', other: 'English' },
  ] as const)(
    'marks only $current as current in $locale',
    ({ locale, current, other }) => {
      renderAt(locale, `/${locale}/computers`);

      expect(link(current)).toHaveAttribute('aria-current', 'true');
      expect(link(other)).not.toHaveAttribute('aria-current');
    },
  );

  it('marks each link with its own language', () => {
    renderAt('en', '/en/computers');

    expect(link('English')).toHaveAttribute('lang', 'en');
    expect(link('Українська')).toHaveAttribute('lang', 'uk');
  });

  it('does not hold back the page while the query is not known yet', () => {
    browser.search = new Promise<string>(() => {});
    render(
      <NextIntlClientProvider locale="en" messages={{}}>
        <p>Computers</p>
        <LanguageSwitch label="Language" />
      </NextIntlClientProvider>,
    );

    expect(screen.getByText('Computers')).toBeVisible();
  });

  it('names both languages without linking them while the query is not known yet', () => {
    renderAt('en', '/en/computers', new Promise<string>(() => {}));

    const group = within(screen.getByRole('group', { name: 'Language' }));
    expect(group.getByText('English')).toBeVisible();
    expect(group.getByText('Українська')).toBeVisible();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('turns the names into links with the query as soon as it is known', async () => {
    let know: (search: string) => void = () => {};
    const search = new Promise<string>((resolve) => {
      know = resolve;
    });
    // React retries a suspended component only after an asynchronous act.
    await act(() => Promise.resolve(renderAt('en', '/en/computers', search)));
    expect(screen.getByText('English')).toBeVisible();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();

    await act(() => Promise.resolve(know('?status=silent')));

    expect(screen.getAllByRole('link')).toHaveLength(2);
    expect(screen.getAllByText('English')).toEqual([link('English')]);
    expect(screen.getAllByText('Українська')).toEqual([link('Українська')]);
    expect(link('English')).toHaveAttribute(
      'href',
      '/en/computers?status=silent',
    );
    expect(link('Українська')).toHaveAttribute(
      'href',
      '/uk/computers?status=silent',
    );
  });
});
