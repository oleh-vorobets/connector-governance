import type { TComputer, TComputerList } from '@/services/computers/types';

type TCounts = TComputerList['counts'];

export const POLICY_VERSION = 14;

export function buildCounts(counts: Partial<TCounts> = {}): TCounts {
  return { confirmed: 0, outstanding: 0, failed: 0, silent: 0, ...counts };
}

export function buildComputer(changes: Partial<TComputer> = {}): TComputer {
  const name = changes.name ?? 'LT-0001';

  return {
    id: `id-of-${name}`,
    name,
    platform: 'windows',
    agentVersion: '1.0.0',
    status: 'confirmed',
    appliedVersion: POLICY_VERSION,
    confirmedAt: '2026-03-09T08:15:00.000Z',
    lastCheckInAt: '2026-03-10T11:57:00.000Z',
    enrolledAt: '2026-01-05T07:00:00.000Z',
    restoredAt: null,
    ...changes,
  };
}

export function buildComputers(
  amount: number,
  changes: Partial<TComputer> = {},
): TComputer[] {
  return Array.from({ length: amount }, (_, index) =>
    buildComputer({
      ...changes,
      name: `LT-${String(index + 1).padStart(4, '0')}`,
    }),
  );
}

/** Counts the given computers, unless the counts are given too. */
export function buildList(changes: Partial<TComputerList> = {}): TComputerList {
  const items = changes.items ?? [];
  const counts = buildCounts();
  for (const { status } of items) counts[status] += 1;

  return { policyVersion: POLICY_VERSION, counts, items, ...changes };
}
