import {
  type ComputerDatabase,
  reported,
  startComputerDatabase,
} from '../../../../../../test/computers/start-computer-database.js';

describe('PrismaComputerRepository', () => {
  let started: ComputerDatabase | undefined;
  let database: ComputerDatabase;

  beforeAll(async () => {
    started = database = await startComputerDatabase();
  }, 60_000);

  afterAll(async () => {
    await started?.stop();
  });

  it.each([
    ['values to the millisecond', {}, reported],
    [
      'nulls',
      reported,
      {
        lastCheckInAt: null,
        appliedVersion: null,
        appliedDigest: null,
        failure: null,
      },
    ],
  ])('returns and stores a change to %s', async (_case, before, changes) => {
    const { computers, add, stored } = database;
    const { computer, key } = await add(before);
    const other = await add();
    const changed = { ...computer, ...changes };

    await expect(
      computers.update(key, (current) => ({ ...current, ...changes })),
    ).resolves.toEqual(changed);

    await expect(stored(computer.machineId)).resolves.toEqual([changed]);
    await expect(stored(other.computer.machineId)).resolves.toEqual([
      other.computer,
    ]);
  });

  it('lets each simultaneous update see the one before it', async () => {
    const { computers, add } = database;
    const { key } = await add({ appliedVersion: 0 });

    const updates = await Promise.all(
      Array.from({ length: 10 }, () =>
        computers.update(key, (before) => ({
          ...before,
          appliedVersion: (before.appliedVersion ?? 0) + 1,
        })),
      ),
    );

    const versions = updates.map((updated) => updated?.appliedVersion ?? 0);
    expect(versions.sort((a, b) => a - b)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10,
    ]);
  });

  it('leaves the computer as it was when the change throws', async () => {
    const { computers, add, stored } = database;
    const { computer, key } = await add(reported);

    await expect(
      computers.update(key, () => {
        throw new Error('change refused by the test');
      }),
    ).rejects.toThrow('change refused by the test');

    await expect(stored(computer.machineId)).resolves.toEqual([computer]);
    await expect(computers.update(key, (before) => before)).resolves.toEqual(
      computer,
    );
  });

  it('removes a computer once, with its credential', async () => {
    const { computers, add, stored } = database;
    const { computer, credentialHash, key } = await add();

    await expect(computers.remove(computer.id)).resolves.toBe(true);

    await expect(computers.remove(computer.id)).resolves.toBe(false);
    await expect(stored(computer.machineId)).resolves.toEqual([]);
    await expect(
      computers.findIdByCredentialHash(credentialHash),
    ).resolves.toBeNull();
    await expect(computers.update(key, (before) => before)).resolves.toBeNull();
  });
});
