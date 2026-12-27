import { NextResponse } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api';
import { stubBackend } from '@/lib/api/__tests__/stubBackend';
import {
  createSession,
  endSession,
  requireAdministrator,
} from '@/services/auth';

const visitor = vi.hoisted((): { headers: Headers; cookies?: unknown } => ({
  headers: new Headers(),
}));

vi.mock('next/headers', () => ({
  headers: () => Promise.resolve(visitor.headers),
  cookies: () => Promise.resolve(visitor.cookies),
}));

vi.mock('next-intl/server', () => ({
  getLocale: () => Promise.resolve('uk'),
}));

function visitWithAccessToken(token: string) {
  const { cookies } = new NextResponse();
  cookies.set('access_token', token);
  visitor.cookies = cookies;
}

const refusal = (status: number) => () =>
  Response.json({ statusCode: status }, { status });

beforeEach(() => {
  visitor.headers = new Headers();
  visitor.cookies = new NextResponse().cookies;
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('createSession', () => {
  const tokens = { accessToken: 'access-1', refreshToken: 'refresh-1' };

  it('posts the email and password to auth/login', async () => {
    const backend = stubBackend(() => Response.json(tokens));

    await createSession('admin@acme.test', 'correct horse');

    expect(await backend.sent()).toEqual([
      {
        method: 'POST',
        url: 'http://api.test/auth/login',
        body: { email: 'admin@acme.test', password: 'correct horse' },
      },
    ]);
  });

  it('resolves with both tokens', async () => {
    stubBackend(() => Response.json(tokens));

    await expect(
      createSession('admin@acme.test', 'correct horse'),
    ).resolves.toEqual({
      accessToken: 'access-1',
      refreshToken: 'refresh-1',
    });
  });

  it("forwards the visitor's address, which the login limit is counted by", async () => {
    visitor.headers = new Headers({ 'x-forwarded-for': '203.0.113.7' });
    const backend = stubBackend(() => Response.json(tokens));

    await createSession('admin@acme.test', 'correct horse');

    expect(backend.requests[0].headers.get('x-forwarded-for')).toBe(
      '203.0.113.7',
    );
  });

  it.each([401, 429])(
    'rejects with an ApiError when the backend answers %i',
    async (status) => {
      stubBackend(refusal(status));

      const error = await createSession('admin@acme.test', 'wrong').catch(
        (reason: unknown) => reason,
      );

      expect(error).toBeInstanceOf(ApiError);
      expect(error).toHaveProperty('status', status);
    },
  );
});

describe('endSession', () => {
  it('posts the refresh token to auth/logout', async () => {
    const backend = stubBackend(() => new Response(null, { status: 204 }));

    await endSession('refresh-1');

    expect(await backend.sent()).toEqual([
      {
        method: 'POST',
        url: 'http://api.test/auth/logout',
        body: { refreshToken: 'refresh-1' },
      },
    ]);
  });

  it('resolves with nothing when the backend answers 204', async () => {
    stubBackend(() => new Response(null, { status: 204 }));

    await expect(endSession('refresh-1')).resolves.toBeUndefined();
  });
});

describe('requireAdministrator', () => {
  it('asks auth/me with the access token from the cookie', async () => {
    visitWithAccessToken('access-1');
    const backend = stubBackend(() =>
      Response.json({ email: 'admin@acme.test' }),
    );

    await requireAdministrator();

    expect(await backend.sent()).toEqual([
      { method: 'GET', url: 'http://api.test/auth/me' },
    ]);
    expect(backend.requests[0].headers.get('authorization')).toBe(
      'Bearer access-1',
    );
  });

  it("resolves with the administrator's email", async () => {
    visitWithAccessToken('access-1');
    stubBackend(() => Response.json({ email: 'admin@acme.test' }));

    await expect(requireAdministrator()).resolves.toEqual({
      email: 'admin@acme.test',
    });
  });

  it('redirects to the login page in the current language on 401', async () => {
    visitWithAccessToken('expired');
    stubBackend(refusal(401));

    await expect(requireAdministrator()).rejects.toHaveProperty(
      'digest',
      expect.stringMatching(/^NEXT_REDIRECT;\w+;\/uk\/login;/),
    );
  });

  it('redirects a visitor without an access token to the login page', async () => {
    stubBackend(refusal(401));

    await expect(requireAdministrator()).rejects.toHaveProperty(
      'digest',
      expect.stringMatching(/^NEXT_REDIRECT;\w+;\/uk\/login;/),
    );
  });

  it('rejects with the ApiError when the backend answers 500', async () => {
    visitWithAccessToken('access-1');
    stubBackend(refusal(500));

    const error = await requireAdministrator().catch(
      (reason: unknown) => reason,
    );

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toHaveProperty('status', 500);
  });

  it('rejects with the same error when the backend cannot be reached', async () => {
    visitWithAccessToken('access-1');
    const unreachable = new TypeError('fetch failed');
    stubBackend(() => Promise.reject(unreachable));

    await expect(requireAdministrator()).rejects.toBe(unreachable);
  });
});
