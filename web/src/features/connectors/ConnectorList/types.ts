import type { TConnector } from '@/services/policy';

export interface IDraftChoice {
  wanted: boolean;
  /** The connector's `changedAt` when the choice was made. */
  changedAt: string | null;
}

/** Choices that differ from the published policy, by connector id. */
export type TDraft = Record<string, IDraftChoice>;

export type TStateFilter = 'all' | 'approved' | 'blocked';

export type TPublishResult =
  | { status: 'published'; version: number }
  | { status: 'conflict' | 'rejected' | 'sessionEnded' | 'unavailable' };

/** What the last thing done with the draft led to. */
export type TOutcome =
  | TPublishResult
  | { status: 'discarded' }
  | { status: 'superseded'; names: string[] };

export interface IConnectorListViewProps {
  /** `approved` follows the policy of `policyVersion`. */
  connectors: TConnector[];
  policyVersion: number;
}

export interface IConnectorRow extends TConnector {
  /** The state in the draft. The published one when it was not changed. */
  wanted: boolean;
}
