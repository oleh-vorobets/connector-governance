import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, userApi } from '@/lib/api';
import { stubBackend } from './stubBackend';

const visitor = vi.hoisted(() => ({
  headers: new Headers(),
  cookies: new Map<string, string>(),
}));

vi.mock('next/headers', () => ({
  headers: () => Promise.resolve(visitor.headers),
  cookies: () =>
    Promise.resolve({
      get: (name: string) => {
        const value = visitor.cookies.get(name);
        return value === undefined ? undefined : { name, value };
      },
    }),
}));

const calls = [
  { method: 'GET', send: () => userApi.get('tickets/12') },
  {
    method: 'POST',
    send: () => userApi.post('tickets/12', { subject: 'VPN is down' }),
  },
  {
    method: 'PATCH',
    send: () => userApi.patch('tickets/12', { subject: 'VPN is down' }),
  },
  { method: 'DELETE', send: () => userApi.delete('tickets/12') },
];
const methodsWithBody = ['POST', 'PATCH'];

beforeEach(() => {
  visitor.headers = new Headers();
  visitor.cookies.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('userApi.get', () => {
  it('sends a GET without a body to the path under API_URL', async () => {
    const backend = stubBackend(() => Response.json({}));

    await userApi.get('tickets/12');

    expect(await backend.sent()).toEqual([
      { method: 'GET', url: 'http://api.test/tickets/12' },
    ]);
  });
});

describe('userApi.delete', () => {
  it('sends a DELETE without a body to the path under API_URL', async () => {
    const backend = stubBackend(() => Response.json({}));

    await userApi.delete('tickets/12');

    expect(await backend.sent()).toEqual([
      { method: 'DELETE', url: 'http://api.test/tickets/12' },
    ]);
  });
});

describe.each(calls.filter(({ method }) => methodsWithBody.includes(method)))(
  'userApi $method',
  ({ method, send }) => {
    it('sends the body as JSON to the path under API_URL', async () => {
      const backend = stubBackend(() => Response.json({}));

      await send();

      expect(await backend.sent()).toEqual([
        {
          method,
          url: 'http://api.test/tickets/12',
          body: { subject: 'VPN is down' },
        },
      ]);
      expect(backend.requests[0].headers.get('content-type')).toBe(
        'application/json',
      );
    });
  },
);

describe.each(calls)('every userApi request: $method', ({ send }) => {
  it('is never cached', async () => {
    const backend = stubBackend(() => Response.json({}));

    await send();

    expect(backend.requests.map(({ cache }) => cache)).toEqual(['no-store']);
  });

  it("forwards the visitor's X-Forwarded-For", async () => {
    visitor.headers = new Headers({
      'x-forwarded-for': '203.0.113.7, 10.0.0.1',
    });
    const backend = stubBackend(() => Response.json({}));

    await send();

    expect(backend.requests[0].headers.get('x-forwarded-for')).toBe(
      '203.0.113.7, 10.0.0.1',
    );
  });

  it('sends no X-Forwarded-For when the visitor has none', async () => {
    const backend = stubBackend(() => Response.json({}));

    await send();

    expect(backend.requests).toHaveLength(1);
    expect(backend.requests[0].headers.has('x-forwarded-for')).toBe(false);
  });

  it('sends the access_token cookie as the bearer token, and no Authorization once it is gone', async () => {
    visitor.cookies.set('refresh_token', 'refresh-1');
    visitor.cookies.set('access_token', 'access-1');
    const backend = stubBackend(() => Response.json({}));

    await send();
    visitor.cookies.delete('access_token');
    await send();

    expect(
      backend.requests.map(({ headers }) => headers.get('authorization')),
    ).toEqual(['Bearer access-1', null]);
  });

  it('resolves with undefined when the answer is a 204 without a body', async () => {
    stubBackend(() => new Response(null, { status: 204 }));

    await expect(send()).resolves.toBeUndefined();
  });

  it('resolves with the parsed JSON body', async () => {
    stubBackend(() => Response.json({ number: 12, subject: 'VPN is down' }));

    await expect(send()).resolves.toEqual({
      number: 12,
      subject: 'VPN is down',
    });
  });

  it('rejects with an ApiError carrying the status of a failed response', async () => {
    stubBackend(() => Response.json({ statusCode: 409 }, { status: 409 }));

    const error = await send().catch((reason: unknown) => reason);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toHaveProperty('status', 409);
  });
});
