import 'server-only';
import { env } from '../env';
import { ApiError } from './ApiError';

/** `T` is `void` for an endpoint that answers 204. */
export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const baseUrl = env.apiUrl.replace(/\/$/, '');
  const response = await fetch(`${baseUrl}/${path}`, init);
  if (!response.ok) throw new ApiError(response.status);
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}
