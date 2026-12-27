import 'server-only';
import { userApi } from '@/lib/api';
import type { TTokenPair } from './types';

export const createSession = (email: string, password: string) =>
  userApi.post<TTokenPair>('auth/login', { email, password });

export const endSession = (refreshToken: string) =>
  userApi.post<void>('auth/logout', { refreshToken });
