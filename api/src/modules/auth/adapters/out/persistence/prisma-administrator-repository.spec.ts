import { randomUUID } from 'node:crypto';
import {
  newAdministrator,
  newSession,
} from '../../../../../../test/auth/auth-records.js';
import {
  type StartedPostgres,
  startPostgres,
} from '../../../../../../test/start-postgres.js';
import { PrismaService } from '../../../../../prisma/prisma.service.js';
import { PrismaAdministratorRepository } from './prisma-administrator-repository.js';

describe('PrismaAdministratorRepository', () => {
  let postgres: StartedPostgres | undefined;
  let prisma: PrismaService | undefined;
  let db: PrismaService;
  let administrators: PrismaAdministratorRepository;

  beforeAll(async () => {
    postgres = await startPostgres();
    prisma = db = new PrismaService(postgres.connectionString);
    administrators = new PrismaAdministratorRepository(db);
  }, 60_000);

  afterAll(async () => {
    await prisma?.$disconnect();
    await postgres?.stop();
  });

  async function revokedAtOf(sessionId: string): Promise<Date | null> {
    const session = await db.administratorSession.findUniqueOrThrow({
      where: { id: sessionId },
    });
    return session.revokedAt;
  }

  it('finds a saved administrator by email and by id', async () => {
    const administrator = newAdministrator();
    await administrators.save(newAdministrator());

    await administrators.save(administrator);

    await expect(
      administrators.findByEmail(administrator.email),
    ).resolves.toEqual(administrator);
    await expect(administrators.findById(administrator.id)).resolves.toEqual(
      administrator,
    );
  });

  it('answers null for an unknown email and an unknown id', async () => {
    await administrators.save(newAdministrator());

    await expect(
      administrators.findByEmail('nobody@example.test'),
    ).resolves.toBeNull();
    await expect(administrators.findById(randomUUID())).resolves.toBeNull();
  });

  it('replaces only the password hash of an existing email', async () => {
    const original = newAdministrator();
    await administrators.save(original);
    const replacement = newAdministrator({
      email: original.email,
      createdAt: new Date('2026-05-05T05:05:05.000Z'),
    });

    await administrators.save(replacement);

    await expect(administrators.findByEmail(original.email)).resolves.toEqual({
      ...original,
      passwordHash: replacement.passwordHash,
    });
    await expect(administrators.findById(replacement.id)).resolves.toBeNull();
  });

  it('revokes the open sessions of an existing email', async () => {
    const administrator = newAdministrator();
    await administrators.save(administrator);
    const open = [newSession(administrator.id), newSession(administrator.id)];
    await db.administratorSession.createMany({ data: open });

    await administrators.save(newAdministrator({ email: administrator.email }));

    for (const { id } of open) {
      const revokedAt = await revokedAtOf(id);
      const age = Date.now() - (revokedAt?.getTime() ?? 0);
      expect(Math.abs(age)).toBeLessThan(10_000);
    }
  });

  it('keeps the time at which a session was already revoked', async () => {
    const administrator = newAdministrator();
    await administrators.save(administrator);
    const revokedAt = new Date('2026-03-02T10:00:00.000Z');
    const revoked = newSession(administrator.id, { revokedAt });
    await db.administratorSession.create({ data: revoked });

    await administrators.save(newAdministrator({ email: administrator.email }));

    await expect(revokedAtOf(revoked.id)).resolves.toEqual(revokedAt);
  });

  it('leaves the sessions of other administrators open', async () => {
    const administrator = newAdministrator();
    const other = newAdministrator();
    await administrators.save(administrator);
    await administrators.save(other);
    const session = newSession(other.id);
    await db.administratorSession.create({ data: session });

    await administrators.save(newAdministrator({ email: administrator.email }));

    await expect(revokedAtOf(session.id)).resolves.toBeNull();
  });

  it('keeps the old password hash when the sessions cannot be revoked', async () => {
    const administrator = newAdministrator();
    await administrators.save(administrator);
    const session = newSession(administrator.id);
    await db.administratorSession.create({ data: session });
    await db.$executeRaw`
      CREATE FUNCTION refuse_update() RETURNS trigger LANGUAGE plpgsql
      AS $$ BEGIN RAISE EXCEPTION 'update refused by the test'; END $$`;
    await db.$executeRaw`
      CREATE TRIGGER refuse_update BEFORE UPDATE ON administrator_sessions
      FOR EACH ROW EXECUTE FUNCTION refuse_update()`;

    try {
      await expect(
        administrators.save(newAdministrator({ email: administrator.email })),
      ).rejects.toThrow();
    } finally {
      await db.$executeRaw`DROP FUNCTION refuse_update CASCADE`;
    }

    await expect(
      administrators.findByEmail(administrator.email),
    ).resolves.toEqual(administrator);
    await expect(revokedAtOf(session.id)).resolves.toBeNull();
  });

  it('accepts two simultaneous saves of the same new email', async () => {
    // Several rounds, because one pair may happen to run one after the other.
    for (let round = 0; round < 10; round += 1) {
      const first = newAdministrator();
      const second = newAdministrator({ email: first.email });

      await Promise.all([
        administrators.save(first),
        administrators.save(second),
      ]);

      const rows = await db.administrator.count({
        where: { email: first.email },
      });
      expect(rows).toBe(1);
    }
  });
});
