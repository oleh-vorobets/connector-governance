import { hasLocale } from 'next-intl';
import createMiddleware from 'next-intl/middleware';
import { type NextRequest, NextResponse } from 'next/server';
import { routing } from './i18n/routing';
import { ApiError, isBackendError } from './lib/api';
import {
  ACCESS_COOKIE,
  REFRESH_COOKIE,
  expiredSessionCookies,
  secondsLeft,
  sessionCookies,
} from './lib/session';
import { refreshSession } from './services/auth/refreshSession';

const REFRESH_WITHIN_SECONDS = 60;

const routeLocale = createMiddleware(routing);

export default async function proxy(request: NextRequest) {
  const { signedIn, changedCookies } = await readSession(request);
  // The forwarded request carries the new pair, for the current render.
  changedCookies.forEach(({ name, value }) =>
    value ? request.cookies.set(name, value) : request.cookies.delete(name),
  );

  const response = route(request, signedIn);
  changedCookies.forEach((cookie) => response.cookies.set(cookie));
  return response;
}

async function readSession(request: NextRequest) {
  const left = secondsLeft(request.cookies.get(ACCESS_COOKIE)?.value);
  const refreshToken = request.cookies.get(REFRESH_COOKIE)?.value;
  if (!refreshToken || left > REFRESH_WITHIN_SECONDS) {
    return { signedIn: left > 0, changedCookies: [] };
  }

  try {
    const visitor = request.headers.get('x-forwarded-for');
    const tokens = await refreshSession(refreshToken, visitor);
    return { signedIn: true, changedCookies: sessionCookies(tokens) };
  } catch (error) {
    if (!isBackendError(error)) throw error;
    // An outage does not end the session. The page shows its own error.
    if (!isTokenRefused(error)) return { signedIn: true, changedCookies: [] };
    return { signedIn: false, changedCookies: expiredSessionCookies() };
  }
}

const isTokenRefused = (error: unknown) =>
  error instanceof ApiError && (error.status === 401 || error.status === 400);

function route(request: NextRequest, signedIn: boolean): NextResponse {
  const { pathname } = request.nextUrl;
  if (pathname === '/api' || pathname.startsWith('/api/')) {
    return NextResponse.next({ request: { headers: request.headers } });
  }

  // A Server Action is a POST. It checks the session itself.
  const isVisit = request.method === 'GET' || request.method === 'HEAD';
  const login = signedIn || !isVisit ? undefined : loginUrl(request);
  return login ? NextResponse.redirect(login) : routeLocale(request);
}

/** Undefined for the login page, and for a path that has no locale yet. */
function loginUrl({ nextUrl }: NextRequest): URL | undefined {
  const { pathname, searchParams } = nextUrl;
  const locale = pathname.split('/')[1];
  if (!hasLocale(routing.locales, locale)) return undefined;

  const page = pathname.slice(locale.length + 1) || '/';
  if (page === '/login') return undefined;

  const query = new URLSearchParams(searchParams);
  query.delete('_rsc');
  const returnTo = query.size > 0 ? `${page}?${query}` : page;
  const login = new URL(`/${locale}/login`, nextUrl);
  if (returnTo !== '/') login.searchParams.set('returnTo', returnTo);
  return login;
}

export const config = {
  // Pages and Route Handlers: skips Next.js internals and files.
  matcher: '/((?!_next|_vercel|.*\\..*).*)',
};
