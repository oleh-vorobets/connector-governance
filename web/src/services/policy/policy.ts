import 'server-only';
import { userApi } from '@/lib/api';
import type { TConnector, TPolicy, TPolicyChange } from './types';

export const getConnectors = () => userApi.get<TConnector[]>('connectors');

export const getPolicy = () => userApi.get<TPolicy>('policy');

export const publishPolicy = (change: TPolicyChange) =>
  userApi.post<TPolicy>('policy', change);
