import { createHash } from 'node:crypto';
import type { ComputerCredentials } from '../../src/modules/computers/application/ports/computer-credentials.js';
import type {
  AuthenticatedComputer,
  ComputerRepository,
} from '../../src/modules/computers/application/ports/computer-repository.js';
import type { Computer } from '../../src/modules/computers/domain/computer.js';
import { FakeClock } from './fake-clock.js';
import { FakeComputerCredentials } from './fake-computer-credentials.js';
import { FakeCurrentPolicy } from './fake-current-policy.js';
import { FakeEnrollmentKey } from './fake-enrollment-key.js';
import { InMemoryComputerRepository } from './in-memory-computer-repository.js';

export function createComputerPorts() {
  return {
    computers: new InMemoryComputerRepository(),
    enrollmentKey: new FakeEnrollmentKey('enrollment-key'),
    credentials: new FakeComputerCredentials(),
    currentPolicy: new FakeCurrentPolicy(),
    clock: new FakeClock('2026-03-10T09:00:00.000Z'),
  };
}

export type ComputerPorts = ReturnType<typeof createComputerPorts>;

export function buildComputer(overrides: Partial<Computer> = {}): Computer {
  const id = overrides.id ?? 'computer-1';
  return {
    id,
    machineId: createHash('sha256').update(id).digest('hex'),
    name: 'TRN-LT-0142',
    platform: 'windows',
    agentVersion: '0.1.0',
    enrolledAt: new Date('2026-03-01T09:00:00.000Z'),
    lastCheckInAt: new Date('2026-03-10T08:59:00.000Z'),
    appliedVersion: null,
    appliedDigest: null,
    confirmedAt: null,
    failure: null,
    restoredAt: null,
    reportedRestoredAt: null,
    ...overrides,
  };
}

/** Stores the computer in the given state and returns its new credential. */
export async function addComputer(
  {
    computers,
    credentials,
  }: { computers: ComputerRepository; credentials: ComputerCredentials },
  overrides: Partial<Computer> = {},
): Promise<string> {
  const computer = buildComputer(overrides);
  const { credential, hash } = credentials.issue();
  const { id, machineId, name, platform, agentVersion, enrolledAt } = computer;
  await computers.enroll({
    id,
    machineId,
    name,
    platform,
    agentVersion,
    enrolledAt,
    credentialHash: hash,
  });
  await computers.update({ id, credentialHash: hash }, () => computer);
  return credential;
}

/** Stores the computer in the given state, as it is known once its new credential is accepted. */
export async function addAuthenticatedComputer(
  ports: ComputerPorts,
  overrides: Partial<Computer> = {},
): Promise<AuthenticatedComputer> {
  const credential = await addComputer(ports, overrides);
  return {
    id: buildComputer(overrides).id,
    credentialHash: ports.credentials.hash(credential),
  };
}
