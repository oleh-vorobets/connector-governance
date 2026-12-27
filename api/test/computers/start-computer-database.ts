import { randomUUID } from 'node:crypto';
import { PrismaComputerRepository } from '../../src/modules/computers/adapters/out/persistence/prisma-computer-repository.js';
import type { Enrollment } from '../../src/modules/computers/application/ports/computer-repository.js';
import type { Computer } from '../../src/modules/computers/domain/computer.js';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { startPostgres } from '../start-postgres.js';
import { addComputer, buildComputer } from './computer-ports.js';
import { FakeComputerCredentials } from './fake-computer-credentials.js';

/** A computer's whole report, with times to the millisecond. */
export const reported = {
  lastCheckInAt: new Date('2026-03-10T08:59:00.123Z'),
  appliedVersion: 2_147_483_647,
  appliedDigest: '5f1c'.repeat(16),
  confirmedAt: new Date('2026-03-05T09:00:00.456Z'),
  failure: 'invalid_policy',
  restoredAt: new Date('2026-03-06T09:00:00.789Z'),
  reportedRestoredAt: new Date('2026-03-06T09:30:00.001Z'),
} as const;

/** What an enrollment forgets about a known machine. */
export const nothingApplied = {
  appliedVersion: null,
  appliedDigest: null,
  confirmedAt: null,
  failure: null,
} as const;

/** Starts the real repository on a disposable PostgreSQL. */
export async function startComputerDatabase() {
  const postgres = await startPostgres();
  const prisma = new PrismaService(postgres.connectionString);
  const computers = new PrismaComputerRepository(prisma);
  const credentials = new FakeComputerCredentials();

  /** Stores a computer and returns it with the hash of its credential. */
  async function add(overrides: Partial<Computer> = {}) {
    const computer = buildComputer({ id: randomUUID(), ...overrides });
    const credential = await addComputer({ computers, credentials }, computer);
    const credentialHash = credentials.hash(credential);
    return {
      computer,
      credentialHash,
      key: { id: computer.id, credentialHash },
    };
  }

  /** The tests share one database, so each looks only at its own machine. */
  async function stored(machineId: string): Promise<Computer[]> {
    const all = await computers.findAll();
    return all.filter((computer) => computer.machineId === machineId);
  }

  function newEnrollment(machine: Partial<Computer> = {}): Enrollment {
    const { id, machineId, name, platform, agentVersion, enrolledAt } =
      buildComputer({ id: randomUUID(), ...machine });
    const details = { machineId, name, platform, agentVersion };
    const { hash: credentialHash } = credentials.issue();
    return { id, ...details, enrolledAt, credentialHash };
  }

  async function stop(): Promise<void> {
    await prisma.$disconnect();
    await postgres.stop();
  }

  return { prisma, computers, add, stored, newEnrollment, stop };
}

export type ComputerDatabase = Awaited<
  ReturnType<typeof startComputerDatabase>
>;
