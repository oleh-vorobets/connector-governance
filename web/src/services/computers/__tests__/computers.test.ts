import { NextResponse } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api';
import { stubBackend } from '@/lib/api/__tests__/stubBackend';
import { getComputers, removeComputer } from '@/services/computers';
import type { TComputerList } from '@/services/computers/types';

const visitor = vi.hoisted((): { cookies?: unknown } => ({}));

vi.mock('next/headers', () => ({
  headers: () => Promise.resolve(new Headers()),
  cookies: () => Promise.resolve(visitor.cookies),
}));

const computerId = '3f2b8c1e-5d4a-4e6f-9a7b-1c2d3e4f5a6b';

const computers: TComputerList = {
  policyVersion: 7,
  counts: { confirmed: 4, outstanding: 2, failed: 1, silent: 3 },
  items: [
    {
      id: computerId,
      name: 'Лаб 3',
      platform: 'windows',
      agentVersion: '1.4.0',
      status: 'failed',
      appliedVersion: 6,
      confirmedAt: null,
      lastCheckInAt: '2026-12-20T09:30:00.000Z',
      enrolledAt: '2026-11-02T08:00:00.000Z',
      restoredAt: null,
    },
  ],
};

const refusal = (status: number) => () =>
  Response.json({ statusCode: status }, { status });

beforeEach(() => {
  const { cookies } = new NextResponse();
  cookies.set('access_token', 'access-1');
  visitor.cookies = cookies;
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('getComputers', () => {
  it.each([
    ['no filter', undefined],
    ['an empty filter', {}],
    ['a filter with nothing set', { status: undefined, search: undefined }],
  ])('asks for all computers without a query for %s', async (_case, filter) => {
    const backend = stubBackend(() => Response.json(computers));

    await getComputers(filter);

    expect(await backend.sent()).toEqual([
      { method: 'GET', url: 'http://api.test/computers' },
    ]);
  });

  it.each([
    ['only the status', { status: 'failed' as const }, { status: 'failed' }],
    ['only the search', { search: 'lab' }, { search: 'lab' }],
    [
      'a search with special characters',
      { search: 'Лаб 3&4' },
      { search: 'Лаб 3&4' },
    ],
    [
      'both the status and the search',
      { status: 'silent' as const, search: 'a+b=c#1' },
      { status: 'silent', search: 'a+b=c#1' },
    ],
  ])('sends %s in the query', async (_case, filter, query) => {
    const backend = stubBackend(() => Response.json(computers));

    await getComputers(filter);

    expect(backend.requests).toHaveLength(1);
    const { origin, pathname, searchParams, hash } = new URL(
      backend.requests[0].url,
    );
    expect(origin + pathname).toBe('http://api.test/computers');
    expect(Object.fromEntries(searchParams)).toEqual(query);
    expect(hash).toBe('');
  });

  it("sends the visitor's access token", async () => {
    const backend = stubBackend(() => Response.json(computers));

    await getComputers();

    expect(backend.requests[0].headers.get('authorization')).toBe(
      'Bearer access-1',
    );
  });

  it("resolves with the backend's answer unchanged", async () => {
    stubBackend(() => Response.json(computers));

    await expect(getComputers()).resolves.toEqual(computers);
  });

  it.each([401, 500])(
    'rejects with an ApiError when the backend answers %i',
    async (status) => {
      stubBackend(refusal(status));

      const error = await getComputers().catch((reason: unknown) => reason);

      expect(error).toBeInstanceOf(ApiError);
      expect(error).toHaveProperty('status', status);
    },
  );
});

describe('removeComputer', () => {
  it("deletes the computer with the visitor's access token", async () => {
    const backend = stubBackend(() => new Response(null, { status: 204 }));

    await removeComputer(computerId);

    expect(await backend.sent()).toEqual([
      {
        method: 'DELETE',
        url: 'http://api.test/computers/3f2b8c1e-5d4a-4e6f-9a7b-1c2d3e4f5a6b',
      },
    ]);
    expect(backend.requests[0].headers.get('authorization')).toBe(
      'Bearer access-1',
    );
  });

  it('resolves with nothing when the backend answers 204', async () => {
    stubBackend(() => new Response(null, { status: 204 }));

    await expect(removeComputer(computerId)).resolves.toBeUndefined();
  });

  it('rejects with an ApiError when the computer does not exist', async () => {
    stubBackend(refusal(404));

    const error = await removeComputer(computerId).catch(
      (reason: unknown) => reason,
    );

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toHaveProperty('status', 404);
  });

  it('keeps an id with path characters inside the computers path', async () => {
    const backend = stubBackend(() => new Response(null, { status: 204 }));

    await removeComputer('../policy');

    expect(backend.requests.map(({ url }) => url)).toEqual([
      'http://api.test/computers/..%2Fpolicy',
    ]);
  });
});
