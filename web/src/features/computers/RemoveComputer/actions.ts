'use server';

import { refresh } from 'next/cache';
import { ApiError, isBackendError } from '@/lib/api';
import { isComputerId } from '@/schemas/computers';
import { requireAdministrator } from '@/services/auth';
import { removeComputer as remove } from '@/services/computers';
import type { TRemoveResult } from './types';

export async function removeComputer(id: string): Promise<TRemoveResult> {
  if (!isComputerId(id)) throw new Error('Not a computer id');

  try {
    await requireAdministrator();
    await removeOnce(id);
  } catch (error) {
    if (!isBackendError(error)) throw error;
    return 'unavailable';
  }

  refresh();
  return 'removed';
}

/** Someone else may have removed it already, which is the wanted result. */
async function removeOnce(id: string) {
  try {
    await remove(id);
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 404) throw error;
  }
}
