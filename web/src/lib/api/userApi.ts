import 'server-only';
import { cookies, headers } from 'next/headers';
import { ACCESS_COOKIE } from '../session';
import { jsonRequest } from './jsonRequest';
import { request } from './request';

export const userApi = {
  get: <T>(path: string) => send<T>('GET', path),
  post: <T>(path: string, body: unknown) => send<T>('POST', path, body),
  patch: <T>(path: string, body: unknown) => send<T>('PATCH', path, body),
  delete: <T = void>(path: string) => send<T>('DELETE', path),
};

async function send<T>(method: string, path: string, body?: unknown) {
  const [visitor, cookieStore] = await Promise.all([headers(), cookies()]);
  return request<T>(
    path,
    jsonRequest({
      method,
      body,
      visitor: visitor.get('x-forwarded-for'),
      accessToken: cookieStore.get(ACCESS_COOKIE)?.value,
    }),
  );
}
