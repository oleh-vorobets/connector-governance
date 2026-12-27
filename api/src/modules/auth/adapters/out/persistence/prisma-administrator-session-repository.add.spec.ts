import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import {
  newAdministrator,
  newSession,
} from '../../../../../../test/auth/auth-records.js';
import {
  type StartedPostgres,
  startPostgres,
} from '../../../../../../test/start-postgres.js';
import { PrismaService } from '../../../../../prisma/prisma.service.js';
import type { Administrator } from '../../../domain/administrator.js';
import { PrismaAdministratorRepository } from './prisma-administrator-repository.js';
import { PrismaAdministratorSessionRepository } from './prisma-administrator-session-repository.js';

const replacedHash = 'replaced-password-hash';

function createSignal() {
  let send = () => {};
  const received = new Promise<void>((resolve) => {
    send = resolve;
  });
  return { send, received };
}

describe('PrismaAdministratorSessionRepository.add', () => {
  let postgres: StartedPostgres | undefined;
  let prisma: PrismaService | undefined;
  let db: PrismaService;
  let administrators: PrismaAdministratorRepository;
  let sessions: PrismaAdministratorSessionRepository;

  beforeAll(async () => {
    postgres = await startPostgres();
    prisma = db = new PrismaService(postgres.connectionString);
    administrators = new PrismaAdministratorRepository(db);
    sessions = new PrismaAdministratorSessionRepository(db);
  }, 60_000);

  afterAll(async () => {
    await prisma?.$disconnect();
    await postgres?.stop();
  });

  async function saveAdministrator(): Promise<Administrator> {
    const administrator = newAdministrator();
    await administrators.save(administrator);
    return administrator;
  }

  it('answers true and stores the session for the current password hash', async () => {
    const administrator = await saveAdministrator();
    const session = newSession(administrator.id);

    await expect(
      sessions.add(session, administrator.passwordHash),
    ).resolves.toBe(true);

    await expect(sessions.findById(session.id)).resolves.toEqual(session);
  });

  it('answers false and stores nothing for a replaced password hash', async () => {
    const administrator = await saveAdministrator();
    await administrators.save({ ...administrator, passwordHash: replacedHash });
    const session = newSession(administrator.id);

    await expect(
      sessions.add(session, administrator.passwordHash),
    ).resolves.toBe(false);

    await expect(sessions.findById(session.id)).resolves.toBeNull();
  });

  it('answers false and stores nothing for an unknown administrator', async () => {
    const session = newSession(randomUUID());

    await expect(sessions.add(session, 'any-hash')).resolves.toBe(false);

    await expect(sessions.findById(session.id)).resolves.toBeNull();
  });

  it('waits for a password change in progress and then answers false', async () => {
    const administrator = await saveAdministrator();
    const session = newSession(administrator.id);
    const updated = createSignal();
    const commit = createSignal();
    const change = db.$transaction(async (tx) => {
      await tx.administrator.update({
        where: { id: administrator.id },
        data: { passwordHash: replacedHash },
      });
      updated.send();
      await commit.received;
    });
    await updated.received;

    const answer = sessions.add(session, administrator.passwordHash);
    const first = await Promise.race([
      answer,
      delay(500).then(() => 'still waiting'),
    ]);
    commit.send();
    await change;

    expect(first).toBe('still waiting');
    await expect(answer).resolves.toBe(false);
    await expect(sessions.findById(session.id)).resolves.toBeNull();
  });

  it('leaves no open session when a password change races with it', async () => {
    // The delay moves the sign-in through the change, so either side may win.
    for (let round = 0; round < 24; round += 1) {
      const administrator = await saveAdministrator();
      const session = newSession(administrator.id);

      await Promise.all([
        administrators.save({ ...administrator, passwordHash: replacedHash }),
        delay(round % 8).then(() =>
          sessions.add(session, administrator.passwordHash),
        ),
      ]);

      const open = await db.administratorSession.count({
        where: { administratorId: administrator.id, revokedAt: null },
      });
      expect(open, `open sessions after round ${round}`).toBe(0);
    }
  });
});
