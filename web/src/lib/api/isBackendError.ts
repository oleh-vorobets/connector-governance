import { ApiError } from './ApiError';

/** The backend refused, or could not be reached (fetch throws a TypeError). */
export const isBackendError = (error: unknown): boolean =>
  error instanceof ApiError || error instanceof TypeError;
