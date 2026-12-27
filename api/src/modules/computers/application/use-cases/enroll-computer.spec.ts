import {
  addComputer,
  buildComputer,
  type ComputerPorts,
  createComputerPorts,
} from '../../../../../test/computers/computer-ports.js';
import { WrongEnrollmentKeyError } from '../../domain/computer-errors.js';
import { EnrollComputer } from './enroll-computer.js';
import { ListComputers } from './list-computers.js';

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const details = {
  machineId: 'machine-1',
  name: 'TRN-MB-0007',
  platform: 'macos',
  agentVersion: '0.2.0',
} as const;

describe('EnrollComputer', () => {
  let ports: ComputerPorts;
  let enrollComputer: EnrollComputer;

  beforeEach(() => {
    ports = createComputerPorts();
    enrollComputer = new EnrollComputer(
      ports.computers,
      ports.enrollmentKey,
      ports.credentials,
      ports.clock,
    );
  });

  it('adds a new machine that has reported nothing yet', async () => {
    const { computerId } = await enrollComputer.execute({
      enrollmentKey: 'enrollment-key',
      ...details,
    });

    expect(computerId).toMatch(UUID);
    await expect(ports.computers.findAll()).resolves.toEqual([
      {
        id: computerId,
        ...details,
        enrolledAt: new Date('2026-03-10T09:00:00.000Z'),
        lastCheckInAt: null,
        appliedVersion: null,
        appliedDigest: null,
        confirmedAt: null,
        failure: null,
        restoredAt: null,
        reportedRestoredAt: null,
      },
    ]);
  });

  it('hands out a credential and stores only its hash', async () => {
    const enroll = vi.spyOn(ports.computers, 'enroll');

    const { computerId, credential } = await enrollComputer.execute({
      enrollmentKey: 'enrollment-key',
      ...details,
    });

    await expect(
      ports.computers.findIdByCredentialHash(
        ports.credentials.hash(credential),
      ),
    ).resolves.toBe(computerId);
    expect(JSON.stringify(enroll.mock.calls)).not.toContain(credential);
  });

  it('updates a known machine, forgets what it applied, and replaces its credential', async () => {
    const known = buildComputer({
      machineId: 'machine-1',
      appliedVersion: 3,
      appliedDigest: 'a'.repeat(64),
      confirmedAt: new Date('2026-03-05T09:00:00.000Z'),
      failure: 'write_failed',
      restoredAt: new Date('2026-03-06T09:00:00.000Z'),
      reportedRestoredAt: new Date('2026-03-06T09:30:00.000Z'),
    });
    const oldCredential = await addComputer(ports, known);

    const { computerId, credential } = await enrollComputer.execute({
      enrollmentKey: 'enrollment-key',
      ...details,
    });

    expect(computerId).toBe('computer-1');
    await expect(ports.computers.findAll()).resolves.toEqual([
      {
        ...known,
        ...details,
        appliedVersion: null,
        appliedDigest: null,
        confirmedAt: null,
        failure: null,
      },
    ]);
    const { computers, credentials } = ports;
    await expect(
      computers.findIdByCredentialHash(credentials.hash(credential)),
    ).resolves.toBe('computer-1');
    await expect(
      computers.findIdByCredentialHash(credentials.hash(oldCredential)),
    ).resolves.toBeNull();
  });

  it('lists a confirmed machine that enrolls again as outstanding', async () => {
    const { computers, currentPolicy, clock } = ports;
    currentPolicy.publish(3);
    await addComputer(ports, {
      machineId: 'machine-1',
      platform: 'macos',
      appliedVersion: 3,
      appliedDigest: currentPolicy.digestFor('macos'),
      confirmedAt: new Date('2026-03-05T09:00:00.000Z'),
    });

    await enrollComputer.execute({
      enrollmentKey: 'enrollment-key',
      ...details,
    });

    const { items } = await new ListComputers(
      computers,
      currentPolicy,
      clock,
    ).execute({});
    expect(items).toMatchObject([
      {
        id: 'computer-1',
        status: 'outstanding',
        appliedVersion: null,
        confirmedAt: null,
        lastCheckInAt: new Date('2026-03-10T08:59:00.000Z'),
      },
    ]);
  });

  it.each([
    ['a new', 'machine-1'],
    ['a known', buildComputer().machineId],
  ])(
    'refuses a wrong key for %s machine and stores nothing',
    async (_case, machineId) => {
      const credential = await addComputer(ports);

      await expect(
        enrollComputer.execute({
          enrollmentKey: 'wrong-key',
          ...details,
          machineId,
        }),
      ).rejects.toBeInstanceOf(WrongEnrollmentKeyError);

      await expect(ports.computers.findAll()).resolves.toEqual([
        buildComputer(),
      ]);
      await expect(
        ports.computers.findIdByCredentialHash(
          ports.credentials.hash(credential),
        ),
      ).resolves.toBe('computer-1');
    },
  );
});
