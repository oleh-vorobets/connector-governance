import { vi } from 'vitest';

/** Replaces `fetch` with the given answer and records what was sent. */
export function stubBackend(answer: () => Response | Promise<Response>) {
  const requests: Request[] = [];

  vi.stubEnv('API_URL', 'http://api.test');
  vi.stubGlobal(
    'fetch',
    async (input: RequestInfo | URL, init?: RequestInit) => {
      // Node's Request does not accept a signal made by jsdom.
      requests.push(new Request(input, { ...init, signal: null }));
      return answer();
    },
  );

  return {
    requests,
    async sent() {
      return Promise.all(
        requests.map(async (request) => {
          const body = await request.clone().text();
          return {
            method: request.method,
            url: request.url,
            ...(body && { body: JSON.parse(body) as unknown }),
          };
        }),
      );
    },
  };
}
