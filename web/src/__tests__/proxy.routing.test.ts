// @vitest-environment node
import { unstable_doesMiddlewareMatch } from 'next/experimental/testing/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { config } from '@/proxy';
import {
  accessToken,
  freshPair,
  now,
  passesThrough,
  redirectTarget,
  refreshSucceeds,
  storedCookie,
  visit,
} from './visitProxy';

const signedIn = { access_token: accessToken(600) };

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('a signed-out visit to a page', () => {
  it.each([
    {
      path: '/uk/computers?status=silent&search=a',
      login: '/uk/login',
      query: { returnTo: '/computers?status=silent&search=a' },
    },
    {
      path: '/en/computers?search=a%26b',
      login: '/en/login',
      query: { returnTo: '/computers?search=a%26b' },
    },
    {
      path: '/en/computers/12',
      login: '/en/login',
      query: { returnTo: '/computers/12' },
    },
    {
      path: '/en/loginx',
      login: '/en/login',
      query: { returnTo: '/loginx' },
    },
    { path: '/en', login: '/en/login', query: {} },
    {
      path: '/uk/computers?status=silent&_rsc=1abc',
      login: '/uk/login',
      query: { returnTo: '/computers?status=silent' },
    },
    {
      path: '/en/computers?_rsc=1abc',
      login: '/en/login',
      query: { returnTo: '/computers' },
    },
    { path: '/en?_rsc=1abc', login: '/en/login', query: {} },
  ])('redirects $path to $login', async ({ path, login, query }) => {
    const response = await visit(path);

    expect(redirectTarget(response)).toEqual({
      status: 307,
      pathname: login,
      query,
    });
  });

  it.each([
    { state: 'expired', token: accessToken(-1) },
    { state: 'unreadable', token: 'garbage' },
  ])(
    'redirects to login when the access token is $state and there is no refresh token',
    async ({ token }) => {
      const backend = refreshSucceeds();

      const response = await visit('/en/computers', {
        cookies: { access_token: token },
      });

      expect(backend.requests).toHaveLength(0);
      expect(redirectTarget(response)).toEqual({
        status: 307,
        pathname: '/en/login',
        query: { returnTo: '/computers' },
      });
    },
  );
});

describe('visits the proxy lets through', () => {
  it.each([
    { name: 'the login page', path: '/en/login' },
    {
      name: 'the login page with a query',
      path: '/uk/login?returnTo=%2Fcomputers',
    },
    { name: 'a Server Action', path: '/en/computers', method: 'POST' },
    { name: 'a Route Handler', path: '/api/connectors' },
    {
      name: 'a Route Handler that changes data',
      path: '/api/connectors',
      method: 'POST',
    },
  ])('signed out: $name', async ({ path, method }) => {
    expect(passesThrough(await visit(path, { method }))).toBe(true);
  });

  it.each(['/en/computers', '/api/connectors'])(
    'an access token in its last minute without a refresh token: %s',
    async (path) => {
      const backend = refreshSucceeds();

      const response = await visit(path, {
        cookies: { access_token: accessToken(30) },
      });

      expect(backend.requests).toHaveLength(0);
      expect(passesThrough(response)).toBe(true);
    },
  );
});

describe('a path without a locale', () => {
  const localized = {
    status: 307,
    pathname: '/en/computers',
    query: { status: 'silent' },
  };

  it.each([
    { state: 'signed in', cookies: signedIn },
    { state: 'signed out', cookies: {} },
  ])('redirects to the localized path: $state', async ({ cookies }) => {
    const response = await visit('/computers?status=silent', { cookies });

    expect(redirectTarget(response)).toEqual(localized);
  });

  it('keeps the new cookies on the redirect after a refresh', async () => {
    refreshSucceeds();

    const response = await visit('/computers?status=silent', {
      cookies: { refresh_token: 'old-refresh' },
    });

    expect(redirectTarget(response)).toEqual(localized);
    expect(storedCookie(response, 'access_token')?.value).toBe(
      freshPair.accessToken,
    );
    expect(storedCookie(response, 'refresh_token')?.value).toBe(
      freshPair.refreshToken,
    );
  });
});

describe('the matcher', () => {
  it.each([
    { url: '/en', covered: true },
    { url: '/en/computers', covered: true },
    { url: '/api/connectors', covered: true },
    { url: '/_next/static/x.js', covered: false },
    { url: '/favicon.ico', covered: false },
    { url: '/robots.txt', covered: false },
  ])('$url: $covered', ({ url, covered }) => {
    expect(unstable_doesMiddlewareMatch({ config, url })).toBe(covered);
  });
});
