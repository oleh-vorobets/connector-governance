import {
  type LastChange,
  PolicyRepository,
} from '../../src/modules/policy/application/ports/policy-repository.js';
import { PolicyVersionConflictError } from '../../src/modules/policy/domain/policy-errors.js';
import type { Policy } from '../../src/modules/policy/domain/policy.js';
import type { Publication } from '../../src/modules/policy/domain/publication.js';

export class InMemoryPolicyRepository extends PolicyRepository {
  private readonly stored = new Map<number, Publication>();

  findCurrent(): Promise<Policy | null> {
    const [newest] = this.newestFirst();
    if (!newest) return Promise.resolve(null);
    const { version, publishedAt, publishedBy, approvedConnectorIds } = newest;
    return Promise.resolve({
      version,
      publishedAt,
      publishedBy,
      approvedConnectorIds,
    });
  }

  add(publication: Publication): Promise<void> {
    if (this.stored.has(publication.version)) {
      return Promise.reject(new PolicyVersionConflictError());
    }
    this.stored.set(publication.version, structuredClone(publication));
    return Promise.resolve();
  }

  findLatest(limit: number): Promise<Publication[]> {
    return Promise.resolve(this.newestFirst().slice(0, limit));
  }

  findLastChanges(): Promise<LastChange[]> {
    const lastChanges = new Map<string, Date>();
    for (const { publishedAt, changes } of this.newestFirst().reverse()) {
      for (const { id } of changes) lastChanges.set(id, publishedAt);
    }
    return Promise.resolve(
      [...lastChanges].map(([connectorId, changedAt]) => ({
        connectorId,
        changedAt,
      })),
    );
  }

  all(): Publication[] {
    return this.newestFirst();
  }

  private newestFirst(): Publication[] {
    return structuredClone([...this.stored.values()]).sort(
      (a, b) => b.version - a.version,
    );
  }
}
