import { NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { signOut } from '@/features/auth/Account/actions';
import { ApiError } from '@/lib/api';
import { endSession } from '@/services/auth';

const browser = vi.hoisted((): { cookies?: unknown } => ({}));

vi.mock('@/services/auth');

vi.mock('next/headers', () => ({
  cookies: () => Promise.resolve(browser.cookies),
}));

vi.mock('next-intl/server', () => ({
  getLocale: () => Promise.resolve('uk'),
}));

let response: NextResponse;

function visitWith(cookies: Record<string, string>) {
  response = new NextResponse();
  Object.entries(cookies).forEach(([name, value]) =>
    response.cookies.set(name, value),
  );
  browser.cookies = response.cookies;
}

function expectBothCookiesCleared() {
  const expired = /; (Expires=Thu, 01 Jan 1970|Max-Age=0)/;
  const sent = response.headers.getSetCookie();

  expect(sent).toHaveLength(2);
  for (const name of ['access_token', 'refresh_token']) {
    const cookie = sent.find((line) => line.startsWith(`${name}=;`));
    expect(cookie, `${name} is cleared`).toMatch(expired);
    expect(cookie).toContain('Path=/;');
  }
}

const toLogin = expect.stringContaining(';/uk/login;') as unknown;

beforeEach(() => {
  vi.resetAllMocks();
  visitWith({ access_token: 'access-1', refresh_token: 'refresh-1' });
});

describe('signOut', () => {
  it('ends the session of the refresh token on the backend', async () => {
    await expect(signOut()).rejects.toHaveProperty('digest');

    expect(vi.mocked(endSession).mock.calls).toEqual([['refresh-1']]);
  });

  it('clears both cookies and redirects to the login page in the current language', async () => {
    await expect(signOut()).rejects.toHaveProperty('digest', toLogin);

    expectBothCookiesCleared();
  });

  it('does the same without calling the backend when there is no refresh token', async () => {
    visitWith({ access_token: 'access-1' });

    await expect(signOut()).rejects.toHaveProperty('digest', toLogin);

    expect(endSession).not.toHaveBeenCalled();
    expectBothCookiesCleared();
  });

  it.each([
    { reason: new ApiError(500) },
    { reason: new TypeError('fetch failed') },
  ])(
    'still clears both cookies and redirects after "$reason.message"',
    async ({ reason }) => {
      vi.mocked(endSession).mockRejectedValue(reason);

      await expect(signOut()).rejects.toHaveProperty('digest', toLogin);

      expectBothCookiesCleared();
    },
  );

  it('throws an unexpected error on, with both cookies cleared', async () => {
    const bug = new Error('bug');
    vi.mocked(endSession).mockRejectedValue(bug);

    await expect(signOut()).rejects.toBe(bug);

    expectBothCookiesCleared();
  });
});
