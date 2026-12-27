import { NextResponse } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api';
import { stubBackend } from '@/lib/api/__tests__/stubBackend';
import { getConnectors, getPolicy, publishPolicy } from '@/services/policy';
import type { TConnector, TPolicy } from '@/services/policy/types';

const visitor = vi.hoisted((): { cookies?: unknown } => ({}));

vi.mock('next/headers', () => ({
  headers: () => Promise.resolve(new Headers()),
  cookies: () => Promise.resolve(visitor.cookies),
}));

const connectors: TConnector[] = [
  {
    id: 'github',
    name: 'GitHub',
    publisher: 'GitHub',
    category: 'Development',
    summary: 'Reads repositories and issues.',
    address: 'https://github.example/mcp',
    approved: false,
    changedAt: null,
  },
  {
    id: 'slack',
    name: 'Slack',
    publisher: 'Slack',
    category: 'Communication',
    summary: 'Reads and sends messages.',
    address: 'https://slack.example/mcp',
    approved: true,
    changedAt: '2026-12-01T09:30:00.000Z',
  },
];

const policy: TPolicy = {
  version: 8,
  publishedAt: '2026-12-01T09:30:00.000Z',
  publishedBy: 'admin@acme.test',
  approvedConnectorIds: ['slack'],
};

const change = { basedOnVersion: 7, approvedConnectorIds: ['slack'] };

beforeEach(() => {
  const { cookies } = new NextResponse();
  cookies.set('access_token', 'access-1');
  visitor.cookies = cookies;
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('getConnectors', () => {
  it('asks for the connectors', async () => {
    const backend = stubBackend(() => Response.json(connectors));

    await getConnectors();

    expect(await backend.sent()).toEqual([
      { method: 'GET', url: 'http://api.test/connectors' },
    ]);
  });

  it('resolves with the connectors as the backend sent them', async () => {
    stubBackend(() => Response.json(connectors));

    await expect(getConnectors()).resolves.toEqual(connectors);
  });
});

describe('getPolicy', () => {
  it('asks for the current policy', async () => {
    const backend = stubBackend(() => Response.json(policy));

    await getPolicy();

    expect(await backend.sent()).toEqual([
      { method: 'GET', url: 'http://api.test/policy' },
    ]);
  });

  it('resolves with the policy as the backend sent it', async () => {
    stubBackend(() => Response.json(policy));

    await expect(getPolicy()).resolves.toEqual(policy);
  });
});

describe('publishPolicy', () => {
  it('posts the version it is based on and the whole new set', async () => {
    const backend = stubBackend(() => Response.json(policy, { status: 201 }));

    await publishPolicy(change);

    expect(await backend.sent()).toEqual([
      {
        method: 'POST',
        url: 'http://api.test/policy',
        body: { basedOnVersion: 7, approvedConnectorIds: ['slack'] },
      },
    ]);
  });

  it('resolves with the new policy', async () => {
    stubBackend(() => Response.json(policy, { status: 201 }));

    await expect(publishPolicy(change)).resolves.toEqual(policy);
  });
});

describe.each([
  { name: 'getConnectors', call: () => getConnectors(), refusal: 401 },
  { name: 'getPolicy', call: () => getPolicy(), refusal: 500 },
  { name: 'publishPolicy', call: () => publishPolicy(change), refusal: 409 },
])('$name on behalf of the administrator', ({ call, refusal }) => {
  it('sends the access token from the cookie', async () => {
    const backend = stubBackend(() => Response.json({}));

    await call();

    expect(backend.requests[0].headers.get('authorization')).toBe(
      'Bearer access-1',
    );
  });

  it(`rejects with an ApiError when the backend answers ${refusal}`, async () => {
    stubBackend(() =>
      Response.json({ statusCode: refusal }, { status: refusal }),
    );

    const error = await call().catch((reason: unknown) => reason);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toHaveProperty('status', refusal);
  });
});
