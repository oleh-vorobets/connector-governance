import 'server-only';
import { request } from './request';

export const publicApi = {
  get: <T>(path: string) => request<T>(path),
};
