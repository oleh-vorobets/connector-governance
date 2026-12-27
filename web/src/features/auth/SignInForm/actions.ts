'use server';

import { getLocale } from 'next-intl/server';
import { cookies } from 'next/headers';
import { redirect } from '@/i18n/navigation';
import { ApiError, isBackendError } from '@/lib/api';
import { sessionCookies } from '@/lib/session';
import { readSignIn } from '@/schemas/signIn';
import { createSession } from '@/services/auth';
import { safeReturnPath } from '@/utils/safeReturnPath';
import type { ISignInState } from './types';

export async function signIn(
  _previous: ISignInState,
  formData: FormData,
): Promise<ISignInState> {
  const { email, password, returnTo, errors } = readSignIn(formData);
  if (errors) return { email, errors };

  try {
    const tokens = await createSession(email, password);
    const cookieStore = await cookies();
    sessionCookies(tokens).forEach((cookie) => cookieStore.set(cookie));
  } catch (error) {
    if (!isBackendError(error)) throw error;
    return { email, errors: { form: explain(error) } };
  }

  return redirect({
    href: safeReturnPath(returnTo),
    locale: await getLocale(),
  });
}

function explain(error: unknown) {
  const status = error instanceof ApiError ? error.status : undefined;
  if (status === 400 || status === 401) return 'wrongDetails';
  return status === 429 ? 'tooManyAttempts' : 'unavailable';
}
