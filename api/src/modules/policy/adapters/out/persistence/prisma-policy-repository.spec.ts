import {
  type StartedPostgres,
  startPostgres,
} from '../../../../../../test/start-postgres.js';
import { PrismaService } from '../../../../../prisma/prisma.service.js';
import { PolicyVersionConflictError } from '../../../domain/policy-errors.js';
import type { Publication } from '../../../domain/publication.js';
import { PrismaPolicyRepository } from './prisma-policy-repository.js';

const slackApproved = { id: 'slack', name: 'Slack', approved: true };
const slackBlocked = { id: 'slack', name: 'Slack', approved: false };
const figmaApproved = { id: 'figma', name: 'Figma', approved: true };
const figmaBlocked = { id: 'figma', name: 'Figma', approved: false };

const first: Publication = {
  version: 1,
  publishedAt: new Date('2026-03-01T09:00:00.123Z'),
  publishedBy: 'ada@example.test',
  approvedConnectorIds: ['figma', 'slack'],
  changes: [figmaApproved, slackApproved],
};
const second: Publication = {
  version: 2,
  publishedAt: new Date('2026-03-02T09:00:00.456Z'),
  publishedBy: 'bob@example.test',
  approvedConnectorIds: ['slack'],
  changes: [figmaBlocked],
};
const third: Publication = {
  version: 3,
  publishedAt: new Date('2026-03-03T09:00:00.789Z'),
  publishedBy: 'ada@example.test',
  approvedConnectorIds: [],
  changes: [slackBlocked],
};

describe('PrismaPolicyRepository', () => {
  let postgres: StartedPostgres | undefined;
  let prisma: PrismaService | undefined;
  let db: PrismaService;
  let policies: PrismaPolicyRepository;

  beforeAll(async () => {
    postgres = await startPostgres();
    prisma = db = new PrismaService(postgres.connectionString);
    policies = new PrismaPolicyRepository(db);
  }, 60_000);

  // Versions are unique in the whole database, so each test needs it empty.
  beforeEach(async () => {
    await db.$executeRaw`
      DO $$ BEGIN EXECUTE (
        SELECT 'TRUNCATE ' || string_agg(format('%I', tablename), ', ')
        FROM pg_tables
        WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'
      ); END $$`;
  });

  afterAll(async () => {
    await prisma?.$disconnect();
    await postgres?.stop();
  });

  async function addAll(...publications: Publication[]): Promise<void> {
    for (const publication of publications) await policies.add(publication);
  }

  async function latest(limit = 10): Promise<Publication[]> {
    const publications = await policies.findLatest(limit);
    return publications.map((publication) => ({
      ...publication,
      changes: publication.changes.toSorted((a, b) => (a.id < b.id ? -1 : 1)),
    }));
  }

  it('has no policy, publications or changes before the first publication', async () => {
    await expect(policies.findCurrent()).resolves.toBeNull();
    await expect(policies.findLatest(10)).resolves.toEqual([]);
    await expect(policies.findLastChanges()).resolves.toEqual([]);
  });

  it('finds the newest policy, without its changes', async () => {
    await addAll(first, second);

    await expect(policies.findCurrent()).resolves.toStrictEqual({
      version: 2,
      publishedAt: new Date('2026-03-02T09:00:00.456Z'),
      publishedBy: 'bob@example.test',
      approvedConnectorIds: ['slack'],
    });
  });

  it('returns whole publications, newest first, up to the limit', async () => {
    await addAll(first, second, third);

    await expect(latest()).resolves.toStrictEqual([third, second, first]);
    await expect(latest(2)).resolves.toStrictEqual([third, second]);
  });

  it('refuses a taken version and keeps the stored publication', async () => {
    await addAll(first);

    await expect(policies.add({ ...third, version: 1 })).rejects.toBeInstanceOf(
      PolicyVersionConflictError,
    );

    await expect(latest()).resolves.toStrictEqual([first]);
  });

  it('stores one of several simultaneous publications of a version', async () => {
    // Several rounds, because one round may happen to run one after the other.
    for (let version = 1; version <= 5; version += 1) {
      const rivals = [first, second, third, first, second].map(
        (publication, index) => ({
          ...publication,
          version,
          publishedBy: `administrator-${index}@example.test`,
        }),
      );

      const results = await Promise.allSettled(
        rivals.map((rival) => policies.add(rival)),
      );

      const winners = rivals.filter(
        (_rival, index) => results[index]?.status === 'fulfilled',
      );
      const refusals = results.filter((result) => result.status === 'rejected');
      expect(winners).toHaveLength(1);
      for (const { reason } of refusals) {
        expect(reason).toBeInstanceOf(PolicyVersionConflictError);
      }
      await expect(latest(1)).resolves.toStrictEqual(winners);
    }
  });

  it('dates every connector that ever changed by its latest change', async () => {
    const canvaApproved = { id: 'canva', name: 'Canva', approved: true };
    await addAll(
      { ...first, changes: [canvaApproved, figmaApproved, slackApproved] },
      second,
      third,
    );

    const lastChanges = await policies.findLastChanges();

    expect(lastChanges).toHaveLength(3);
    expect(lastChanges).toEqual(
      expect.arrayContaining([
        { connectorId: 'canva', changedAt: first.publishedAt },
        { connectorId: 'figma', changedAt: second.publishedAt },
        { connectorId: 'slack', changedAt: third.publishedAt },
      ]),
    );
  });
});
