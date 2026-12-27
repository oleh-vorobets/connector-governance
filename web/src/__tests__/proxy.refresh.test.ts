// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  accessToken,
  forwardedCookies,
  freshPair,
  now,
  passesThrough,
  refreshSucceeds,
  storedCookie,
  visit,
} from './visitProxy';

const minutes = (count: number) => count * 60;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe.each(['/en/computers', '/api/connectors'])(
  'a visit to %s with an access token valid for more than a minute',
  (path) => {
    it.each([
      { name: 'an ordinary token', token: accessToken(61) },
      {
        name: 'a token whose payload needs the URL-safe alphabet',
        token: accessToken(minutes(10), { sub: '??????' }),
      },
    ])('passes through without a refresh: $name', async ({ token }) => {
      const backend = refreshSucceeds();

      const response = await visit(path, {
        cookies: { access_token: token, refresh_token: 'old-refresh' },
      });

      expect(backend.requests).toHaveLength(0);
      expect(passesThrough(response)).toBe(true);
      expect(storedCookie(response, 'access_token')).toBeUndefined();
      expect(storedCookie(response, 'refresh_token')).toBeUndefined();
    });
  },
);

describe('refreshing the session', () => {
  it.each([
    { state: 'missing', token: undefined },
    { state: 'expired', token: accessToken(-1) },
    {
      state: 'expiring within a minute',
      token: accessToken(59),
    },
    { state: 'not a JWT', token: 'garbage' },
    {
      state: 'a JWT with an unreadable payload',
      token: 'e30.bm90IGpzb24.signature',
    },
  ])(
    'sends the refresh token once when the access token is $state',
    async ({ token }) => {
      const backend = refreshSucceeds();

      const response = await visit('/en/computers', {
        cookies: { access_token: token, refresh_token: 'old-refresh' },
      });

      expect(await backend.sent()).toEqual([
        {
          method: 'POST',
          url: 'http://api.test/auth/refresh',
          body: { refreshToken: 'old-refresh' },
        },
      ]);
      expect(backend.requests[0].headers.get('content-type')).toContain(
        'application/json',
      );
      expect(passesThrough(response)).toBe(true);
    },
  );

  it.each([
    { method: 'GET', path: '/en/computers' },
    { method: 'POST', path: '/en/computers' },
    { method: 'GET', path: '/en/login' },
    { method: 'GET', path: '/api/connectors' },
  ])(
    'gives the new pair to the browser and to the current request: $method $path',
    async ({ method, path }) => {
      refreshSucceeds();

      const response = await visit(path, {
        method,
        cookies: {
          theme: 'dark',
          access_token: accessToken(-1),
          refresh_token: 'old-refresh',
        },
      });

      const attributes = {
        httponly: 'yes',
        secure: 'yes',
        samesite: 'lax',
        path: '/',
      };
      expect(storedCookie(response, 'access_token')).toMatchObject({
        ...attributes,
        value: freshPair.accessToken,
        'max-age': '900',
      });
      expect(storedCookie(response, 'refresh_token')).toMatchObject({
        ...attributes,
        value: freshPair.refreshToken,
        'max-age': '2592000',
      });
      expect(forwardedCookies(response)).toEqual([
        `access_token=${freshPair.accessToken}`,
        `refresh_token=${freshPair.refreshToken}`,
        'theme=dark',
      ]);
      expect(passesThrough(response)).toBe(true);
    },
  );

  it.each([
    {
      name: "forwards the visitor's address",
      address: '203.0.113.7, 10.0.0.1',
    },
    { name: 'sends no address when the visitor has none', address: null },
  ])('$name and is never cached', async ({ address }) => {
    const backend = refreshSucceeds();

    await visit('/en/computers', {
      cookies: { refresh_token: 'old-refresh' },
      headers: address ? { 'x-forwarded-for': address } : {},
    });

    expect(
      backend.requests.map(({ cache, headers }) => ({
        cache,
        address: headers.get('x-forwarded-for'),
      })),
    ).toEqual([{ cache: 'no-store', address }]);
  });
});
