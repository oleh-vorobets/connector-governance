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
import {
  type AdministratorSession,
  rotateSession,
} from '../../../domain/administrator-session.js';
import { PrismaAdministratorSessionRepository } from './prisma-administrator-session-repository.js';

const rotatedAt = new Date('2026-03-05T12:00:00.789Z');
const revokedAt = new Date('2026-03-06T12:00:00.789Z');

function rotated(session: AdministratorSession): AdministratorSession {
  const nextTokenHash = `token-hash-${session.id}-${session.rotation + 1}`;
  return rotateSession(session, nextTokenHash, rotatedAt);
}

describe('PrismaAdministratorSessionRepository', () => {
  let postgres: StartedPostgres | undefined;
  let prisma: PrismaService | undefined;
  let sessions: PrismaAdministratorSessionRepository;
  const administrator = newAdministrator();

  beforeAll(async () => {
    postgres = await startPostgres();
    prisma = new PrismaService(postgres.connectionString);
    await prisma.administrator.create({ data: administrator });
    sessions = new PrismaAdministratorSessionRepository(prisma);
  }, 60_000);

  afterAll(async () => {
    await prisma?.$disconnect();
    await postgres?.stop();
  });

  async function addSession(): Promise<AdministratorSession> {
    const session = newSession(administrator.id);
    await sessions.add(session, administrator.passwordHash);
    return session;
  }

  describe('findById', () => {
    it('finds the session with that id', async () => {
      await addSession();
      const session = await addSession();

      await expect(sessions.findById(session.id)).resolves.toEqual(session);
    });

    it('answers null for an unknown id', async () => {
      await addSession();

      await expect(sessions.findById(randomUUID())).resolves.toBeNull();
    });
  });

  describe('saveRotation', () => {
    it('stores each next rotation and answers true', async () => {
      const first = rotated(await addSession());
      const second = rotated(first);

      await expect(sessions.saveRotation(first)).resolves.toBe(true);
      await expect(sessions.saveRotation(second)).resolves.toBe(true);

      await expect(sessions.findById(second.id)).resolves.toEqual(second);
    });

    it('answers false and changes nothing when the session was rotated', async () => {
      const session = await addSession();
      const winner = rotated(session);
      await sessions.saveRotation(winner);
      const late = rotateSession(
        session,
        `late-token-hash-${session.id}`,
        new Date('2026-03-05T12:00:01.000Z'),
      );

      await expect(sessions.saveRotation(late)).resolves.toBe(false);

      await expect(sessions.findById(winner.id)).resolves.toEqual(winner);
    });

    it('answers false and changes nothing when the session was revoked', async () => {
      const session = await addSession();
      await sessions.revoke(session.id, revokedAt);

      await expect(sessions.saveRotation(rotated(session))).resolves.toBe(
        false,
      );

      await expect(sessions.findById(session.id)).resolves.toEqual({
        ...session,
        revokedAt,
      });
    });

    it('answers true to exactly one of several simultaneous rotations', async () => {
      const session = await addSession();
      const next = rotated(session);

      const answers = await Promise.all(
        Array.from({ length: 8 }, () => sessions.saveRotation(next)),
      );

      expect(answers.filter((stored) => stored)).toHaveLength(1);
      await expect(sessions.findById(next.id)).resolves.toEqual(next);
    });
  });

  describe('revoke', () => {
    it('revokes the given session only', async () => {
      const session = await addSession();
      const other = await addSession();

      await sessions.revoke(session.id, revokedAt);

      await expect(sessions.findById(session.id)).resolves.toEqual({
        ...session,
        revokedAt,
      });
      await expect(sessions.findById(other.id)).resolves.toEqual(other);
    });

    it('keeps the time of the first revocation', async () => {
      const session = await addSession();
      await sessions.revoke(session.id, revokedAt);

      await sessions.revoke(session.id, new Date('2026-03-07T12:00:00.000Z'));

      await expect(sessions.findById(session.id)).resolves.toEqual({
        ...session,
        revokedAt,
      });
    });

    it('accepts an unknown id', async () => {
      await expect(
        sessions.revoke(randomUUID(), revokedAt),
      ).resolves.toBeUndefined();
    });
  });
});
