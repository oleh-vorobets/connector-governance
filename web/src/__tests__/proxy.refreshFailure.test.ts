// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  accessToken,
  backendIsDown,
  forwardedCookies,
  isCleared,
  now,
  passesThrough,
  redirectTarget,
  refreshAnswers,
  storedCookie,
  visit,
} from './visitProxy';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('when the backend refuses the refresh token', () => {
  const cookies = {
    access_token: accessToken(-1),
    refresh_token: 'old-refresh',
  };

  it.each([400, 401])(
    'clears both cookies and asks to sign in: %i',
    async (status) => {
      refreshAnswers(status);

      const response = await visit('/en/computers', { cookies });

      expect(isCleared(response, 'access_token')).toBe(true);
      expect(isCleared(response, 'refresh_token')).toBe(true);
      expect(redirectTarget(response)).toEqual({
        status: 307,
        pathname: '/en/login',
        query: { returnTo: '/computers' },
      });
    },
  );

  it.each([
    { method: 'GET', path: '/en/login' },
    { method: 'POST', path: '/en/computers' },
    { method: 'GET', path: '/api/connectors' },
  ])(
    'clears both cookies and passes through: $method $path',
    async ({ method, path }) => {
      refreshAnswers(401);

      const response = await visit(path, { method, cookies });

      expect(isCleared(response, 'access_token')).toBe(true);
      expect(isCleared(response, 'refresh_token')).toBe(true);
      expect(passesThrough(response)).toBe(true);
    },
  );
});

describe.each([
  { failure: '429', stub: () => refreshAnswers(429) },
  { failure: '500', stub: () => refreshAnswers(500) },
  { failure: '503', stub: () => refreshAnswers(503) },
  { failure: 'no connection', stub: backendIsDown },
])('when the refresh could not be done: $failure', ({ stub }) => {
  describe.each(['/en/computers', '/api/connectors'])('%s', (path) => {
    it.each([
      { state: 'expires within a minute', token: accessToken(30) },
      { state: 'has expired', token: accessToken(-1) },
      { state: 'is missing', token: undefined },
    ])(
      'keeps the session and passes through when the access token $state',
      async ({ token }) => {
        stub();

        const response = await visit(path, {
          cookies: { access_token: token, refresh_token: 'old-refresh' },
        });

        expect(storedCookie(response, 'access_token')).toBeUndefined();
        expect(storedCookie(response, 'refresh_token')).toBeUndefined();
        expect(passesThrough(response)).toBe(true);
        expect(forwardedCookies(response)).toEqual([
          ...(token ? [`access_token=${token}`] : []),
          'refresh_token=old-refresh',
        ]);
      },
    );
  });
});
