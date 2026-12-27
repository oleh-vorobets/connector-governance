import type { Connector } from './connector.js';
import {
  NothingToPublishError,
  PolicyVersionConflictError,
  UnknownConnectorError,
} from './policy-errors.js';
import type { Policy } from './policy.js';

export interface ConnectorChange {
  id: string;
  /** Kept as it was at publication, because the catalog can change later. */
  name: string;
  approved: boolean;
}

export interface Publication {
  version: number;
  publishedAt: Date;
  publishedBy: string;
  approvedConnectorIds: string[];
  changes: ConnectorChange[];
}

export function preparePublication(input: {
  current: Policy;
  catalog: Connector[];
  basedOnVersion: number;
  approvedConnectorIds: string[];
  publishedBy: string;
  now: Date;
}): Publication {
  const { current, basedOnVersion, publishedBy, now } = input;
  if (basedOnVersion !== current.version) {
    throw new PolicyVersionConflictError();
  }

  const names = new Map(input.catalog.map(({ id, name }) => [id, name]));
  const next = new Set(input.approvedConnectorIds);
  const unknown = [...next].filter((id) => !names.has(id));
  if (unknown.length > 0) throw new UnknownConnectorError(unknown);

  const previous = new Set(current.approvedConnectorIds);
  const changes = [...new Set([...next, ...previous])]
    .filter((id) => next.has(id) !== previous.has(id))
    .map((id) => ({ id, name: names.get(id) ?? id, approved: next.has(id) }));
  // Computers already lost what left the catalog, so dropping it alone changes nothing.
  if (!changes.some(({ id }) => names.has(id))) {
    throw new NothingToPublishError();
  }

  return {
    version: current.version + 1,
    publishedAt: now,
    publishedBy,
    approvedConnectorIds: [...next].sort(),
    changes,
  };
}
