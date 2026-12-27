export const PLATFORMS = ['windows', 'macos', 'linux'] as const;
export type Platform = (typeof PLATFORMS)[number];

export const CHECK_IN_FAILURES = ['write_failed', 'invalid_policy'] as const;
export type CheckInFailure = (typeof CHECK_IN_FAILURES)[number];

export interface Computer {
  id: string;
  machineId: string;
  name: string;
  platform: Platform;
  agentVersion: string;
  enrolledAt: Date;
  lastCheckInAt: Date | null;
  appliedVersion: number | null;
  appliedDigest: string | null;
  confirmedAt: Date | null;
  failure: CheckInFailure | null;
  restoredAt: Date | null;
  /** The latest value the agent sent, which differs from restoredAt when its clock is ahead. */
  reportedRestoredAt: Date | null;
}
