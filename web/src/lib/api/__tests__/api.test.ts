import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, publicApi } from '@/lib/api';

const fetchMock = vi.fn<typeof fetch>();

function sentRequests() {
  return fetchMock.mock.calls.map(([input, init]) =>
    input instanceof Request
      ? { url: input.url, method: input.method }
      : { url: input.toString(), method: init?.method ?? 'GET' },
  );
}

describe('publicApi.get', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    vi.stubEnv('API_URL', 'http://api.test');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('sends a GET to the path under API_URL', async () => {
    fetchMock.mockResolvedValue(Response.json({ id: 1 }));

    await publicApi.get('products/1');

    expect(sentRequests()).toEqual([
      { url: 'http://api.test/products/1', method: 'GET' },
    ]);
  });

  it('resolves with the parsed JSON body', async () => {
    fetchMock.mockResolvedValue(Response.json({ id: 1, name: 'Lamp' }));

    const product = await publicApi.get<{ id: number; name: string }>(
      'products/1',
    );

    expect(product).toEqual({ id: 1, name: 'Lamp' });
  });

  it('requests the same URL when API_URL ends with a slash', async () => {
    vi.stubEnv('API_URL', 'http://api.test/');
    fetchMock.mockResolvedValue(Response.json({ id: 1 }));

    await publicApi.get('products/1');

    expect(sentRequests()).toEqual([
      { url: 'http://api.test/products/1', method: 'GET' },
    ]);
  });

  it('reads API_URL on every call', async () => {
    fetchMock.mockImplementation(() =>
      Promise.resolve(Response.json({ id: 1 })),
    );

    await publicApi.get('products/1');
    vi.stubEnv('API_URL', 'http://other.test');
    await publicApi.get('products/1');

    expect(sentRequests().map(({ url }) => url)).toEqual([
      'http://api.test/products/1',
      'http://other.test/products/1',
    ]);
  });

  it('rejects with an ApiError carrying the status of a failed response', async () => {
    fetchMock.mockResolvedValue(new Response('Not Found', { status: 404 }));

    const error = await publicApi
      .get('products/1')
      .catch((reason: unknown) => reason);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toBeInstanceOf(Error);
    expect(error).toHaveProperty('status', 404);
  });

  it('rejects without sending a request when API_URL is not set', async () => {
    vi.stubEnv('API_URL', undefined);

    await expect(publicApi.get('products/1')).rejects.toThrow(
      /^API_URL is not set$/,
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
