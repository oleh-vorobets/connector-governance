import type { TConnector, TPolicy } from '@/services/policy';
import type { IConnectorRow, TStateFilter } from './types';

/**
 * Someone can publish between the two requests. Approvals older than the
 * version they are sent with would undo that publication.
 */
export const withPolicy = (
  connectors: TConnector[],
  { approvedConnectorIds }: TPolicy,
): TConnector[] =>
  connectors.map((connector) => ({
    ...connector,
    approved: approvedConnectorIds.includes(connector.id),
  }));

export const readStateFilter = (value: string | null): TStateFilter =>
  value === 'approved' || value === 'blocked' ? value : 'all';

export const withoutProtocol = (address: string) =>
  address.replace(/^https:\/\//, '');

/** A changed row matches its published and its wanted state, so it stays put. */
export function matches(
  row: IConnectorRow,
  search: string,
  state: TStateFilter,
): boolean {
  const { name, summary, publisher, approved, wanted } = row;
  const isApproved = state === 'approved';
  if (state !== 'all' && approved !== isApproved && wanted !== isApproved)
    return false;

  const text = search.trim().toLowerCase();
  return [name, summary, publisher, withoutProtocol(row.address)].some(
    (value) => value.toLowerCase().includes(text),
  );
}
