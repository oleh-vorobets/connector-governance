import { randomUUID } from 'node:crypto';
import { buildComputer } from '../../../../../../test/computers/computer-ports.js';
import {
  type ComputerDatabase,
  nothingApplied,
  reported,
  startComputerDatabase,
} from '../../../../../../test/computers/start-computer-database.js';
import type { Computer } from '../../../domain/computer.js';

describe('PrismaComputerRepository enrollment', () => {
  let started: ComputerDatabase | undefined;
  let database: ComputerDatabase;

  beforeAll(async () => {
    started = database = await startComputerDatabase();
  }, 60_000);

  afterAll(async () => {
    await started?.stop();
  });

  const report = (before: Computer): Computer => ({ ...before, ...reported });

  /** Asked outside the locking transaction, which would see a cached answer. */
  async function untilAnUpdateIsBlocked(): Promise<void> {
    await vi.waitFor(
      async () => {
        const blocked = await database.prisma.$queryRaw`
          SELECT pid FROM pg_stat_activity
          WHERE datname = current_database() AND wait_event_type = 'Lock'`;
        expect(blocked).toHaveLength(1);
      },
      { timeout: 5_000, interval: 20 },
    );
  }

  it('enrolls a new machine that has reported nothing', async () => {
    const { computers, stored, newEnrollment } = database;
    const enrollment = newEnrollment({
      platform: 'linux',
      enrolledAt: new Date('2026-03-01T09:00:00.123Z'),
    });

    await expect(computers.enroll(enrollment)).resolves.toBe(enrollment.id);

    const { credentialHash, ...details } = enrollment;
    await expect(stored(enrollment.machineId)).resolves.toEqual([
      buildComputer({ ...details, ...nothingApplied, lastCheckInAt: null }),
    ]);
    await expect(
      computers.findIdByCredentialHash(credentialHash),
    ).resolves.toBe(enrollment.id);
  });

  it('updates a known machine, replaces its credential, and forgets only what it applied', async () => {
    const { computers, add, stored, newEnrollment } = database;
    const { computer, credentialHash } = await add(reported);
    const details = {
      machineId: computer.machineId,
      name: 'TRN-MB-0007',
      platform: 'macos',
      agentVersion: '0.2.0',
    } as const;
    const again = newEnrollment({
      ...details,
      enrolledAt: new Date('2026-04-01T09:00:00.000Z'),
    });

    await expect(computers.enroll(again)).resolves.toBe(computer.id);

    await expect(stored(computer.machineId)).resolves.toEqual([
      { ...computer, ...details, ...nothingApplied },
    ]);
    await expect(
      computers.findIdByCredentialHash(again.credentialHash),
    ).resolves.toBe(computer.id);
    await expect(
      computers.findIdByCredentialHash(credentialHash),
    ).resolves.toBeNull();
  });

  it('gives simultaneous enrollments of a machine one id and one credential', async () => {
    const { computers, stored, newEnrollment } = database;
    // Several rounds, because one group may happen to run one after the other.
    for (let round = 0; round < 5; round += 1) {
      const machineId = randomUUID().replaceAll('-', '').repeat(2);
      const enrollments = Array.from({ length: 8 }, () =>
        newEnrollment({ machineId }),
      );

      const ids = await Promise.all(
        enrollments.map((enrollment) => computers.enroll(enrollment)),
      );

      const [computer, ...others] = await stored(machineId);
      expect(others).toEqual([]);
      expect(new Set(ids)).toEqual(new Set([computer?.id]));
      const owners = await Promise.all(
        enrollments.map(({ credentialHash }) =>
          computers.findIdByCredentialHash(credentialHash),
        ),
      );
      expect(owners.filter((id) => id !== null)).toEqual([computer?.id]);
    }
  });

  it('refuses an update with a replaced credential', async () => {
    const { computers, add, stored, newEnrollment } = database;
    const { computer, key } = await add();
    await computers.enroll(newEnrollment({ machineId: computer.machineId }));
    const change = vi.fn(report);

    await expect(computers.update(key, change)).resolves.toBeNull();

    expect(change).not.toHaveBeenCalled();
    await expect(stored(computer.machineId)).resolves.toEqual([computer]);
  });

  it('refuses an update that was waiting while an enrollment replaced its credential', async () => {
    const { prisma, computers, add, stored, newEnrollment } = database;
    const { computer, key } = await add(reported);
    const { credentialHash } = newEnrollment();
    const change = vi.fn(report);

    // Returned inside an object, because the transaction would wait for a bare promise.
    const { update } = await prisma.$transaction(
      async (transaction) => {
        await transaction.computer.update({
          where: { id: computer.id },
          data: { credentialHash, ...nothingApplied },
        });
        const update = computers.update(key, change);
        await Promise.race([untilAnUpdateIsBlocked(), update]);
        return { update };
      },
      { timeout: 10_000 },
    );

    await expect(update).resolves.toBeNull();
    expect(change).not.toHaveBeenCalled();
    await expect(stored(computer.machineId)).resolves.toEqual([
      { ...computer, ...nothingApplied },
    ]);
  }, 15_000);
});
