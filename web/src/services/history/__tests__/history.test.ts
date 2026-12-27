import { NextResponse } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api';
import { stubBackend } from '@/lib/api/__tests__/stubBackend';
import { getHistory } from '@/services/history';
import type { THistoryEntry } from '@/services/history/types';

const visitor = vi.hoisted((): { cookies?: unknown } => ({}));

vi.mock('next/headers', () => ({
  headers: () => Promise.resolve(new Headers()),
  cookies: () => Promise.resolve(visitor.cookies),
}));

const entry = (version: number, publishedAt: string): THistoryEntry => ({
  version,
  publishedAt,
  publishedBy: 'admin@acme.test',
  approved: [{ id: 'slack', name: 'Slack' }],
  blocked: [],
});

beforeEach(() => {
  const { cookies } = new NextResponse();
  cookies.set('access_token', 'access-1');
  visitor.cookies = cookies;
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('getHistory', () => {
  it("asks for the history with the visitor's access token", async () => {
    const backend = stubBackend(() => Response.json([]));

    await getHistory();

    expect(await backend.sent()).toEqual([
      { method: 'GET', url: 'http://api.test/history' },
    ]);
    expect(backend.requests[0].headers.get('authorization')).toBe(
      'Bearer access-1',
    );
  });

  it('resolves with the entries in the order received', async () => {
    // Sorted by neither version nor date, so any sorting shows up.
    const entries = [
      entry(2, '2026-12-02T10:00:00.000Z'),
      entry(3, '2026-12-03T10:00:00.000Z'),
      entry(1, '2026-12-01T10:00:00.000Z'),
    ];
    stubBackend(() => Response.json(entries));

    await expect(getHistory()).resolves.toEqual(entries);
  });

  it.each([401, 500])(
    'rejects with an ApiError when the backend answers %i',
    async (status) => {
      stubBackend(() => Response.json({ statusCode: status }, { status }));

      const error = await getHistory().catch((reason: unknown) => reason);

      expect(error).toBeInstanceOf(ApiError);
      expect(error).toHaveProperty('status', status);
    },
  );
});
