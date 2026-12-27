import type { Policy } from '../../domain/policy.js';
import type { Publication } from '../../domain/publication.js';

export interface LastChange {
  connectorId: string;
  changedAt: Date;
}

export abstract class PolicyRepository {
  /** Null before the first publication. */
  abstract findCurrent(): Promise<Policy | null>;

  /** Rejects with PolicyVersionConflictError when the version is taken. */
  abstract add(publication: Publication): Promise<void>;

  /** Newest first. */
  abstract findLatest(limit: number): Promise<Publication[]>;

  /** One entry for each connector that any publication changed. */
  abstract findLastChanges(): Promise<LastChange[]>;
}
