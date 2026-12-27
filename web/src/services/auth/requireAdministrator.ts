import 'server-only';
import { getLocale } from 'next-intl/server';
import { cookies } from 'next/headers';
import { cache } from 'react';
import { redirect } from '@/i18n/navigation';
import { ApiError, userApi } from '@/lib/api';
import { ACCESS_COOKIE, REFRESH_COOKIE, secondsLeft } from '@/lib/session';
import type { TAdministrator } from './types';

/**
 * The signed-in administrator. Sends the visitor to the login page when the
 * backend does not accept the session, and throws when the session could not be
 * refreshed. Asked once per request.
 */
export const requireAdministrator = cache(async (): Promise<TAdministrator> => {
  const administrator = await readAdministrator();
  if (administrator) return administrator;
  return redirect({ href: '/login', locale: await getLocale() });
});

async function readAdministrator() {
  try {
    return await userApi.get<TAdministrator>('auth/me');
  } catch (error) {
    const isRefused = error instanceof ApiError && error.status === 401;
    if (isRefused && !(await isRefreshOverdue())) return null;
    throw error;
  }
}

/** `proxy.ts` leaves such a pair only when the backend could not answer it. */
async function isRefreshOverdue() {
  const cookieStore = await cookies();
  const left = secondsLeft(cookieStore.get(ACCESS_COOKIE)?.value);
  return left === 0 && cookieStore.has(REFRESH_COOKIE);
}
