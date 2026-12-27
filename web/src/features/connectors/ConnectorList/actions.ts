'use server';

import { refresh } from 'next/cache';
import { ApiError, isBackendError } from '@/lib/api';
import { readPolicyChange } from '@/schemas/policyChange';
import { publishPolicy } from '@/services/policy';
import type { TPublishResult } from './types';

/**
 * The backend checks the session. An ended one is an answer here, because a
 * redirect would take the administrator away from the review.
 */
export async function publishChange(change: unknown): Promise<TPublishResult> {
  const result = await publish(change);
  const isListOutdated =
    result.status !== 'sessionEnded' && result.status !== 'unavailable';
  if (isListOutdated) refresh();
  return result;
}

async function publish(input: unknown): Promise<TPublishResult> {
  const change = readPolicyChange(input);
  if (!change) return { status: 'rejected' };

  try {
    const { version } = await publishPolicy(change);
    return { status: 'published', version };
  } catch (error) {
    if (!isBackendError(error)) throw error;
    return { status: explain(error) };
  }
}

function explain(error: unknown) {
  const status = error instanceof ApiError ? error.status : undefined;
  if (status === 401) return 'sessionEnded';
  if (status === 409) return 'conflict';
  return status === 400 || status === 422 ? 'rejected' : 'unavailable';
}
