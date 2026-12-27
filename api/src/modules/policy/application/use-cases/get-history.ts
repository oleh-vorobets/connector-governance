import { byName } from '../../domain/by-name.js';
import type { ConnectorChange } from '../../domain/publication.js';
import type { PolicyRepository } from '../ports/policy-repository.js';

const MAX_ENTRIES = 100;

export interface ChangedConnector {
  id: string;
  name: string;
}

export interface HistoryEntry {
  version: number;
  publishedAt: Date;
  publishedBy: string;
  approved: ChangedConnector[];
  blocked: ChangedConnector[];
}

export class GetHistory {
  constructor(private readonly policies: PolicyRepository) {}

  async execute(): Promise<HistoryEntry[]> {
    const publications = await this.policies.findLatest(MAX_ENTRIES);
    return publications.map(
      ({ version, publishedAt, publishedBy, changes }) => ({
        version,
        publishedAt,
        publishedBy,
        approved: changedTo(true, changes),
        blocked: changedTo(false, changes),
      }),
    );
  }
}

function changedTo(
  approved: boolean,
  changes: ConnectorChange[],
): ChangedConnector[] {
  return changes
    .filter((change) => change.approved === approved)
    .map(({ id, name }) => ({ id, name }))
    .sort(byName);
}
