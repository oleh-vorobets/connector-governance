import { type Policy, unpublishedPolicy } from '../../domain/policy.js';
import type { ConnectorCatalog } from '../ports/connector-catalog.js';
import type { PolicyRepository } from '../ports/policy-repository.js';

export class GetPolicy {
  constructor(
    private readonly policies: PolicyRepository,
    private readonly catalog: ConnectorCatalog,
  ) {}

  /** Leaves out approved connectors that are no longer in the catalog. */
  async execute(): Promise<Policy> {
    const [current, connectors] = await Promise.all([
      this.policies.findCurrent(),
      this.catalog.all(),
    ]);
    const policy = current ?? unpublishedPolicy();
    const known = new Set(connectors.map(({ id }) => id));
    return {
      ...policy,
      approvedConnectorIds: policy.approvedConnectorIds.filter((id) =>
        known.has(id),
      ),
    };
  }
}
