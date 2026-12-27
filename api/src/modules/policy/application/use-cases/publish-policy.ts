import { type Policy, unpublishedPolicy } from '../../domain/policy.js';
import { preparePublication } from '../../domain/publication.js';
import type { Clock } from '../ports/clock.js';
import type { ConnectorCatalog } from '../ports/connector-catalog.js';
import type { PolicyRepository } from '../ports/policy-repository.js';
import type { PublisherDirectory } from '../ports/publisher-directory.js';

export class PublishPolicy {
  constructor(
    private readonly policies: PolicyRepository,
    private readonly catalog: ConnectorCatalog,
    private readonly publishers: PublisherDirectory,
    private readonly clock: Clock,
  ) {}

  async execute(input: {
    basedOnVersion: number;
    approvedConnectorIds: string[];
    administratorId: string;
  }): Promise<Policy> {
    const [current, catalog, publishedBy] = await Promise.all([
      this.policies.findCurrent(),
      this.catalog.all(),
      this.publishers.emailOf(input.administratorId),
    ]);
    const { changes, ...policy } = preparePublication({
      current: current ?? unpublishedPolicy(),
      catalog,
      basedOnVersion: input.basedOnVersion,
      approvedConnectorIds: input.approvedConnectorIds,
      publishedBy,
      now: this.clock.now(),
    });

    await this.policies.add({ ...policy, changes });
    return policy;
  }
}
