import { NextRequest, type NextResponse } from 'next/server';
import { stubBackend } from '@/lib/api/__tests__/stubBackend';
import proxy from '@/proxy';

export const now = new Date('2026-03-02T09:00:00Z');

export const freshPair = {
  accessToken: 'new-access.token-value.signature',
  refreshToken: 'new-refresh-token',
};

interface IVisit {
  method?: string;
  cookies?: Record<string, string | undefined>;
  headers?: Record<string, string>;
}

/** An unsigned JWT: the proxy reads only its expiry. */
export function accessToken(secondsLeft: number, claims: object = {}) {
  const encode = (part: object) =>
    Buffer.from(JSON.stringify(part)).toString('base64url');
  const exp = now.getTime() / 1000 + secondsLeft;
  return `${encode({ alg: 'HS256' })}.${encode({ ...claims, exp })}.signature`;
}

export function visit(
  path: string,
  { method = 'GET', cookies = {}, headers = {} }: IVisit = {},
): Promise<NextResponse> {
  const cookie = Object.entries(cookies)
    .filter(([, value]) => value !== undefined)
    .map((pair) => pair.join('='))
    .join('; ');
  const request = new NextRequest(new URL(path, 'http://web.test'), {
    method,
    headers: { ...headers, ...(cookie && { cookie }) },
  });
  return Promise.resolve(proxy(request));
}

export const refreshSucceeds = () =>
  stubBackend(() => Response.json(freshPair));

export const refreshAnswers = (status: number) =>
  stubBackend(() => Response.json({ statusCode: status }, { status }));

export const backendIsDown = () =>
  stubBackend(() => {
    throw new TypeError('fetch failed');
  });

/** The cookie the browser is told to store, with lower-case attributes. */
export function storedCookie(response: Response, name: string) {
  const line = response.headers
    .getSetCookie()
    .find((header) => header.startsWith(`${name}=`));
  if (!line) return undefined;

  const [pair, ...attributes] = line.split(/;\s*/);
  return {
    value: pair.slice(name.length + 1),
    ...Object.fromEntries(
      attributes.map((attribute) => {
        const [key, value = 'yes'] = attribute.toLowerCase().split('=');
        return [key, value];
      }),
    ),
  } as Record<string, string>;
}

export function isCleared(response: Response, name: string) {
  const cookie = storedCookie(response, name);
  if (!cookie) return false;
  const expired =
    cookie['max-age'] === '0' || Date.parse(cookie.expires) <= now.getTime();
  return cookie.value === '' && cookie.path === '/' && expired;
}

/** The cookies the page or Route Handler will see, as sorted `name=value`. */
export function forwardedCookies(response: Response) {
  const overridden = response.headers.get('x-middleware-override-headers');
  if (!overridden?.split(',').includes('cookie')) return undefined;
  return response.headers
    .get('x-middleware-request-cookie')
    ?.split(/;\s*/)
    .sort();
}

export function redirectTarget(response: Response) {
  const location = response.headers.get('location');
  if (!location) return undefined;
  const { pathname, searchParams } = new URL(location, 'http://web.test');
  return {
    status: response.status,
    pathname,
    query: Object.fromEntries(searchParams),
  };
}

export const passesThrough = (response: Response) =>
  response.headers.get('x-middleware-next') === '1' &&
  !response.headers.has('location');
