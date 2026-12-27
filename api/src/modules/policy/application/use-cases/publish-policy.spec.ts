import { makeFirstTwoReadsMeet } from '../../../../../test/policy/make-first-two-reads-meet.js';
import {
  createPolicyPorts,
  type PolicyPorts,
} from '../../../../../test/policy/policy-ports.js';
import { publish } from '../../../../../test/policy/publish.js';
import {
  NothingToPublishError,
  PolicyVersionConflictError,
  UnknownConnectorError,
} from '../../domain/policy-errors.js';
import { PublishPolicy } from './publish-policy.js';

describe('PublishPolicy', () => {
  const administratorId = 'administrator-2';
  let ports: PolicyPorts;
  let publishPolicy: PublishPolicy;

  beforeEach(() => {
    ports = createPolicyPorts();
    publishPolicy = new PublishPolicy(
      ports.policies,
      ports.catalog,
      ports.publishers,
      ports.clock,
    );
  });

  it('publishes version 1 as a sorted set, dated by the clock and signed by the administrator', async () => {
    ports.clock.set('2026-03-04T12:30:00.000Z');

    const policy = await publishPolicy.execute({
      basedOnVersion: 0,
      approvedConnectorIds: ['slack', 'figma', 'slack'],
      administratorId,
    });

    expect(policy).toStrictEqual({
      version: 1,
      publishedAt: new Date('2026-03-04T12:30:00.000Z'),
      publishedBy: 'second@example.test',
      approvedConnectorIds: ['figma', 'slack'],
    });
    await expect(ports.policies.findCurrent()).resolves.toEqual(policy);
  });

  it.each([
    ['another set', ['notion', 'figma'], ['figma', 'notion']],
    ['an empty set', [], []],
  ])(
    'replaces the whole policy with %s',
    async (_case, approvedConnectorIds, expected) => {
      await publish(ports, ['slack', 'figma']);

      const policy = await publishPolicy.execute({
        basedOnVersion: 1,
        approvedConnectorIds,
        administratorId,
      });

      expect(policy).toMatchObject({
        version: 2,
        approvedConnectorIds: expected,
      });
      await expect(ports.policies.findCurrent()).resolves.toEqual(policy);
    },
  );

  it.each([
    ['an older version', 1, ['canva']],
    ['a newer version', 3, ['canva']],
    ['an older version with an unknown connector', 1, ['jira']],
    ['an older version with nothing to change', 1, ['figma']],
  ])(
    'refuses a publication based on %s as a conflict',
    async (_case, basedOnVersion, approvedConnectorIds) => {
      await publish(ports, ['slack']);
      await publish(ports, ['figma']);
      const stored = ports.policies.all();

      await expect(
        publishPolicy.execute({
          basedOnVersion,
          approvedConnectorIds,
          administratorId,
        }),
      ).rejects.toBeInstanceOf(PolicyVersionConflictError);

      expect(ports.policies.all()).toEqual(stored);
    },
  );

  it('stores only one of two publications started at the same time', async () => {
    makeFirstTwoReadsMeet(ports.policies);

    const results = await Promise.allSettled(
      ['slack', 'figma'].map((id) =>
        publishPolicy.execute({
          basedOnVersion: 0,
          approvedConnectorIds: [id],
          administratorId,
        }),
      ),
    );

    const published = results.filter((result) => result.status === 'fulfilled');
    const refused = results.filter((result) => result.status === 'rejected');
    expect(published).toHaveLength(1);
    expect(refused).toHaveLength(1);
    expect(refused[0]?.reason).toBeInstanceOf(PolicyVersionConflictError);
    expect(ports.policies.all()).toMatchObject([published[0]?.value]);
  });

  it('refuses a connector that is not in the catalog', async () => {
    await expect(
      publishPolicy.execute({
        basedOnVersion: 0,
        approvedConnectorIds: ['slack', 'jira'],
        administratorId,
      }),
    ).rejects.toEqual(new UnknownConnectorError(['jira']));

    expect(ports.policies.all()).toEqual([]);
  });

  it('refuses an empty first publication', async () => {
    await expect(
      publishPolicy.execute({
        basedOnVersion: 0,
        approvedConnectorIds: [],
        administratorId,
      }),
    ).rejects.toBeInstanceOf(NothingToPublishError);

    expect(ports.policies.all()).toEqual([]);
  });

  it('refuses the current set, whatever its order and duplicates', async () => {
    await publish(ports, ['figma', 'slack']);
    const stored = ports.policies.all();

    await expect(
      publishPolicy.execute({
        basedOnVersion: 1,
        approvedConnectorIds: ['slack', 'figma', 'slack'],
        administratorId,
      }),
    ).rejects.toBeInstanceOf(NothingToPublishError);

    expect(ports.policies.all()).toEqual(stored);
  });

  it.each([
    ['the others stay approved', ['slack', 'figma'], ['slack']],
    ['nothing else was approved', ['figma'], []],
  ])(
    'refuses to only drop a connector that left the catalog when %s',
    async (_case, approved, visible) => {
      await publish(ports, approved);
      ports.catalog.remove('figma');
      const stored = ports.policies.all();
      const attempt = (basedOnVersion: number, ids: string[]) =>
        publishPolicy.execute({
          basedOnVersion,
          approvedConnectorIds: ids,
          administratorId,
        });

      await expect(attempt(1, visible)).rejects.toBeInstanceOf(
        NothingToPublishError,
      );
      await expect(attempt(0, visible)).rejects.toBeInstanceOf(
        PolicyVersionConflictError,
      );
      await expect(attempt(1, approved)).rejects.toEqual(
        new UnknownConnectorError(['figma']),
      );
      expect(ports.policies.all()).toEqual(stored);
    },
  );
});
