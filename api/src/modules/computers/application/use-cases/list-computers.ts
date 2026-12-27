import { type ComputerStatus, statusOf } from '../../domain/computer-status.js';
import type { Computer } from '../../domain/computer.js';
import type { Clock } from '../ports/clock.js';
import type { ComputerRepository } from '../ports/computer-repository.js';
import type { CurrentPolicy } from '../ports/current-policy.js';

const MAX_ITEMS = 200;
const ATTENTION: ComputerStatus[] = [
  'failed',
  'silent',
  'outstanding',
  'confirmed',
];

export interface ComputerListing extends Omit<
  Computer,
  'machineId' | 'appliedDigest' | 'failure' | 'reportedRestoredAt'
> {
  status: ComputerStatus;
}

export interface ComputerOverview {
  policyVersion: number;
  counts: Record<ComputerStatus, number>;
  items: ComputerListing[];
}

export class ListComputers {
  constructor(
    private readonly computers: ComputerRepository,
    private readonly currentPolicy: CurrentPolicy,
    private readonly clock: Clock,
  ) {}

  async execute(filter: {
    status?: ComputerStatus;
    search?: string;
  }): Promise<ComputerOverview> {
    const [computers, { version, packages }] = await Promise.all([
      this.computers.findAll(),
      this.currentPolicy.get(),
    ]);
    const now = this.clock.now();
    const listings = computers.map((computer) =>
      toListing(
        computer,
        statusOf(computer, packages[computer.platform].digest, now),
      ),
    );
    const counts = { confirmed: 0, outstanding: 0, failed: 0, silent: 0 };
    for (const { status } of listings) counts[status] += 1;

    const search = (filter.search ?? '').toLowerCase();
    const items = listings
      .filter(
        ({ name, status }) =>
          (!filter.status || status === filter.status) &&
          name.toLowerCase().includes(search),
      )
      .sort(byAttention)
      .slice(0, MAX_ITEMS);
    return { policyVersion: version, counts, items };
  }
}

function byAttention(a: ComputerListing, b: ComputerListing): number {
  return (
    ATTENTION.indexOf(a.status) - ATTENTION.indexOf(b.status) ||
    compare(a.name.toLowerCase(), b.name.toLowerCase()) ||
    compare(a.id, b.id)
  );
}

function compare(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

function toListing(
  computer: Computer,
  status: ComputerStatus,
): ComputerListing {
  return {
    id: computer.id,
    name: computer.name,
    platform: computer.platform,
    agentVersion: computer.agentVersion,
    status,
    appliedVersion: computer.appliedVersion,
    confirmedAt: computer.confirmedAt,
    lastCheckInAt: computer.lastCheckInAt,
    enrolledAt: computer.enrolledAt,
    restoredAt: computer.restoredAt,
  };
}
