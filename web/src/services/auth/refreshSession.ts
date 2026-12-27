import 'server-only';
import { jsonRequest, request } from '@/lib/api';
import type { TTokenPair } from './types';

/**
 * For `proxy.ts` only, and not exported from the index: the proxy cannot load
 * modules that depend on next-intl's page configuration.
 */
export const refreshSession = (refreshToken: string, visitor: string | null) =>
  request<TTokenPair>(
    'auth/refresh',
    jsonRequest({ method: 'POST', body: { refreshToken }, visitor }),
  );
