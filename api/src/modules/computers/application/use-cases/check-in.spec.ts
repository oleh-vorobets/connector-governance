import {
  addAuthenticatedComputer,
  addComputer,
  buildComputer,
  type ComputerPorts,
  createComputerPorts,
} from '../../../../../test/computers/computer-ports.js';
import { UnknownCredentialError } from '../../domain/computer-errors.js';
import { CheckIn } from './check-in.js';
import { ListComputers } from './list-computers.js';

const report = {
  agentVersion: '0.2.0',
  name: 'TRN-LT-RENAMED',
  appliedVersion: 2,
  appliedDigest: 'a'.repeat(64),
  failure: null,
  restoredAt: null,
};

describe('CheckIn', () => {
  let ports: ComputerPorts;
  let checkIn: CheckIn;

  beforeEach(() => {
    ports = createComputerPorts();
    checkIn = new CheckIn(ports.computers, ports.currentPolicy, ports.clock);
  });

  it('stores what the agent reports and when, for that computer only', async () => {
    const computer = await addAuthenticatedComputer(ports, {
      id: 'computer-1',
      lastCheckInAt: null,
    });
    await addComputer(ports, { id: 'computer-2' });

    await checkIn.execute(computer, { ...report, failure: 'write_failed' });

    await expect(ports.computers.findAll()).resolves.toEqual([
      {
        ...buildComputer({ id: 'computer-1' }),
        name: 'TRN-LT-RENAMED',
        agentVersion: '0.2.0',
        appliedVersion: 2,
        appliedDigest: 'a'.repeat(64),
        confirmedAt: new Date('2026-03-10T09:00:00.000Z'),
        failure: 'write_failed',
        lastCheckInAt: new Date('2026-03-10T09:00:00.000Z'),
      },
      buildComputer({ id: 'computer-2' }),
    ]);
  });

  it('clears the failure when the next check-in reports none', async () => {
    const computer = await addAuthenticatedComputer(ports, {
      failure: 'invalid_policy',
    });

    await checkIn.execute(computer, report);

    await expect(ports.computers.findAll()).resolves.toMatchObject([
      { failure: null },
    ]);
  });

  it.each([
    { current: 0, applied: 0 },
    { current: 3, applied: 3 },
    { current: 3, applied: 2 },
  ])(
    'sends no policy when the files of current version $current are applied as version $applied',
    async ({ current, applied }) => {
      const computer = await addAuthenticatedComputer(ports, {
        platform: 'macos',
      });
      ports.currentPolicy.publish(current);

      await expect(
        checkIn.execute(computer, {
          ...report,
          appliedVersion: applied,
          appliedDigest: ports.currentPolicy.digestFor('macos'),
        }),
      ).resolves.toEqual({ policy: null, checkInSeconds: 60 });
    },
  );

  it.each([
    { platform: 'windows', contents: 'policy 3 for windows' },
    { platform: 'macos', contents: 'policy 3 for macos' },
    { platform: 'linux', contents: 'policy 3 for linux' },
  ] as const)(
    'sends the files for $platform when an older version is applied',
    async ({ platform, contents }) => {
      const computer = await addAuthenticatedComputer(ports, { platform });
      ports.currentPolicy.publish(3);

      await expect(checkIn.execute(computer, report)).resolves.toEqual({
        policy: {
          version: 3,
          digest: ports.currentPolicy.digestFor(platform),
          files: [{ path: 'requirements.toml', contents }],
        },
        checkInSeconds: 60,
      });
    },
  );

  it('sends the policy when the same version has other files now', async () => {
    const computer = await addAuthenticatedComputer(ports);
    ports.currentPolicy.publish(3);
    const appliedDigest = ports.currentPolicy.digestFor('windows');
    ports.currentPolicy.changeFiles();

    const { policy } = await checkIn.execute(computer, {
      ...report,
      appliedVersion: 3,
      appliedDigest,
    });

    expect(policy).toMatchObject({
      version: 3,
      digest: ports.currentPolicy.digestFor('windows'),
    });
  });

  it('sends the policy when the files of another platform are applied', async () => {
    const computer = await addAuthenticatedComputer(ports);
    ports.currentPolicy.publish(3);

    const { policy } = await checkIn.execute(computer, {
      ...report,
      appliedVersion: 3,
      appliedDigest: ports.currentPolicy.digestFor('linux'),
    });

    expect(policy).toMatchObject({
      digest: ports.currentPolicy.digestFor('windows'),
    });
  });

  it.each([0, 3])(
    'sends policy %i to a computer that lost its files, and lists it as failed',
    async (version) => {
      ports.currentPolicy.publish(version);
      const digest = ports.currentPolicy.digestFor('windows');
      const computer = await addAuthenticatedComputer(ports, {
        appliedVersion: version,
        appliedDigest: digest,
        confirmedAt: new Date('2026-03-05T09:00:00.000Z'),
      });

      const { policy } = await checkIn.execute(computer, {
        ...report,
        appliedVersion: null,
        appliedDigest: null,
        failure: 'write_failed',
      });

      expect(policy).toMatchObject({ version, digest });
      const { computers, currentPolicy, clock } = ports;
      const { items } = await new ListComputers(
        computers,
        currentPolicy,
        clock,
      ).execute({});
      expect(items).toMatchObject([
        { status: 'failed', appliedVersion: null, confirmedAt: null },
      ]);
    },
  );

  it('refuses a computer that no longer exists', async () => {
    const computer = await addAuthenticatedComputer(ports);
    await ports.computers.remove('computer-1');

    await expect(checkIn.execute(computer, report)).rejects.toBeInstanceOf(
      UnknownCredentialError,
    );
  });

  it('refuses a credential replaced after it was accepted, stores nothing, and accepts the new one', async () => {
    const replaced = await addAuthenticatedComputer(ports);
    const current = await addAuthenticatedComputer(ports);

    await expect(checkIn.execute(replaced, report)).rejects.toBeInstanceOf(
      UnknownCredentialError,
    );
    await expect(ports.computers.findAll()).resolves.toEqual([buildComputer()]);
    await expect(checkIn.execute(current, report)).resolves.toMatchObject({
      checkInSeconds: 60,
    });
  });
});
