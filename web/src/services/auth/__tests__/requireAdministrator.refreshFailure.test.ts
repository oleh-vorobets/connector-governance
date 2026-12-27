// @vitest-environment node
import { NextResponse } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { accessToken, now } from '@/__tests__/visitProxy';
import { ApiError } from '@/lib/api';
import { stubBackend } from '@/lib/api/__tests__/stubBackend';
import { requireAdministrator } from '@/services/auth';

const visitor = vi.hoisted((): { cookies?: unknown } => ({}));

vi.mock('next/headers', () => ({
  headers: () => Promise.resolve(new Headers()),
  cookies: () => Promise.resolve(visitor.cookies),
}));

vi.mock('next-intl/server', () => ({
  getLocale: () => Promise.resolve('uk'),
}));

function visitWith(tokens: { access?: string; refresh?: string }) {
  const { cookies } = new NextResponse();
  if (tokens.access) cookies.set('access_token', tokens.access);
  if (tokens.refresh) cookies.set('refresh_token', tokens.refresh);
  visitor.cookies = cookies;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now });
  stubBackend(() => Response.json({ statusCode: 401 }, { status: 401 }));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('requireAdministrator when the backend answers 401', () => {
  it.each([
    { state: 'missing', access: undefined },
    { state: 'expired', access: accessToken(-1) },
  ])(
    'rejects with the ApiError when the access token is $state and a refresh token is left',
    async ({ access }) => {
      visitWith({ access, refresh: 'refresh-1' });

      const error = await requireAdministrator().catch(
        (reason: unknown) => reason,
      );

      expect(error).toBeInstanceOf(ApiError);
      expect(error).toHaveProperty('status', 401);
    },
  );

  it.each([
    {
      name: 'there is no refresh token',
      tokens: { access: accessToken(-1) },
    },
    {
      name: 'the access token has time left',
      tokens: { access: accessToken(600), refresh: 'refresh-1' },
    },
  ])('redirects to the login page when $name', async ({ tokens }) => {
    visitWith(tokens);

    await expect(requireAdministrator()).rejects.toHaveProperty(
      'digest',
      expect.stringMatching(/^NEXT_REDIRECT;\w+;\/uk\/login;/),
    );
  });
});
