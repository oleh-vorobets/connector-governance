import { byName } from '../../domain/by-name.js';
import type { Connector } from '../../domain/connector.js';
import type { ConnectorCatalog } from '../ports/connector-catalog.js';
import type { PolicyRepository } from '../ports/policy-repository.js';

export interface ConnectorListing extends Connector {
  approved: boolean;
  changedAt: Date | null;
}

export class ListConnectors {
  constructor(
    private readonly catalog: ConnectorCatalog,
    private readonly policies: PolicyRepository,
  ) {}

  async execute(): Promise<ConnectorListing[]> {
    const [connectors, policy, lastChanges] = await Promise.all([
      this.catalog.all(),
      this.policies.findCurrent(),
      this.policies.findLastChanges(),
    ]);
    const approved = new Set(policy?.approvedConnectorIds);
    const changedAt = new Map(
      lastChanges.map((change) => [change.connectorId, change.changedAt]),
    );

    return connectors
      .map((connector) => ({
        ...connector,
        approved: approved.has(connector.id),
        changedAt: changedAt.get(connector.id) ?? null,
      }))
      .sort(byName);
  }
}
