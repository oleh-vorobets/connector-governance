import 'server-only';
import { userApi } from '@/lib/api';
import type { THistoryEntry } from './types';

/** Newest first, at most 100. */
export const getHistory = () => userApi.get<THistoryEntry[]>('history');
