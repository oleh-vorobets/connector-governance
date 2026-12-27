import { render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { describe, expect, it, vi } from 'vitest';
import { NavLink } from '@/components/layouts/AppShell/components/NavLink';

const browser = vi.hoisted(() => ({ pathname: '/en' }));

vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  usePathname: () => browser.pathname,
}));

function renderNavLink(options: {
  at: string;
  href: string;
  locale?: 'en' | 'uk';
}) {
  browser.pathname = options.at;
  render(
    <NextIntlClientProvider locale={options.locale ?? 'en'} messages={{}}>
      <NavLink href={options.href} icon={<svg data-testid="icon" />}>
        Computers
      </NavLink>
    </NextIntlClientProvider>,
  );
  return screen.getByRole('link', { name: 'Computers' });
}

describe('NavLink', () => {
  it('shows its icon inside the link', () => {
    const link = renderNavLink({ at: '/en', href: '/computers' });

    expect(link).toContainElement(screen.getByTestId('icon'));
  });

  it.each([
    { locale: 'en', href: '/computers', target: '/en/computers' },
    { locale: 'uk', href: '/computers', target: '/uk/computers' },
    { locale: 'en', href: '/', target: '/en' },
    { locale: 'uk', href: '/', target: '/uk' },
  ] as const)(
    'points $href at $target in $locale',
    ({ locale, href, target }) => {
      const link = renderNavLink({ at: `/${locale}`, href, locale });

      expect(link).toHaveAttribute('href', target);
    },
  );

  it.each([
    { locale: 'en', href: '/computers', at: '/en/computers' },
    { locale: 'en', href: '/computers', at: '/en/computers/abc' },
    { locale: 'uk', href: '/computers', at: '/uk/computers' },
    { locale: 'en', href: '/', at: '/en' },
    { locale: 'uk', href: '/', at: '/uk' },
  ] as const)('marks $href as the current page at $at', (options) => {
    expect(renderNavLink(options)).toHaveAttribute('aria-current', 'page');
  });

  it.each([
    { href: '/computers', at: '/en' },
    { href: '/computers', at: '/en/computersx' },
    { href: '/computers', at: '/en/connectors' },
    { href: '/', at: '/en/computers' },
  ])('does not mark $href as the current page at $at', (options) => {
    expect(renderNavLink(options)).not.toHaveAttribute('aria-current');
  });
});
