'use server';

import { getLocale } from 'next-intl/server';
import { cookies } from 'next/headers';
import { redirect } from '@/i18n/navigation';
import { isBackendError } from '@/lib/api';
import { REFRESH_COOKIE, expiredSessionCookies } from '@/lib/session';
import { endSession } from '@/services/auth';

export async function signOut(): Promise<void> {
  const cookieStore = await cookies();
  const refreshToken = cookieStore.get(REFRESH_COOKIE)?.value;
  expiredSessionCookies().forEach((cookie) => cookieStore.set(cookie));

  try {
    if (refreshToken) await endSession(refreshToken);
  } catch (error) {
    // This browser is signed out either way.
    if (!isBackendError(error)) throw error;
  }

  redirect({ href: '/login', locale: await getLocale() });
}
