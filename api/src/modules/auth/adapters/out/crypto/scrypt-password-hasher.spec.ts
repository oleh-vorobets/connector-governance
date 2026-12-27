import { ScryptPasswordHasher } from './scrypt-password-hasher.js';

const password = 'correct horse battery';

describe('ScryptPasswordHasher', () => {
  const hasher = new ScryptPasswordHasher();

  it.each([
    ['ASCII', password, 'correct horse battery!'],
    [
      'non-ASCII',
      'дуже довгий пароль \u{1F511}',
      'дуже довгий пароль \u{1F512}',
    ],
  ])(
    'tells the right %s password from a wrong one',
    async (_kind, right, wrong) => {
      const hash = await hasher.hash(right);

      await expect(hasher.matches(right, hash)).resolves.toBe(true);
      await expect(hasher.matches(wrong, hash)).resolves.toBe(false);
    },
  );

  it('salts each hash, so equal passwords get different hashes', async () => {
    const first = await hasher.hash(password);
    const second = await hasher.hash(password);

    expect(first).not.toBe(second);
    await expect(hasher.matches(password, first)).resolves.toBe(true);
    await expect(hasher.matches(password, second)).resolves.toBe(true);
  });

  it('does not keep the password in the hash', async () => {
    await expect(hasher.hash(password)).resolves.not.toContain(password);
  });

  it.each([password, ''])(
    'answers false for %j without a hash',
    async (attempt) => {
      await expect(hasher.matches(attempt, null)).resolves.toBe(false);
    },
  );

  it('works as long without a hash as for a wrong password', async () => {
    const hash = await hasher.hash(password);
    const timeCheck = async (against: string | null) => {
      const start = performance.now();
      await hasher.matches('a wrong password', against);
      return performance.now() - start;
    };
    const wrongPassword: number[] = [];
    const withoutHash: number[] = [];

    for (let run = 0; run < 7; run += 1) {
      wrongPassword.push(await timeCheck(hash));
      withoutHash.push(await timeCheck(null));
    }

    // The fastest run is the one least disturbed by the rest of the machine.
    expect(Math.min(...withoutHash)).toBeGreaterThanOrEqual(
      Math.min(...wrongPassword) / 2,
    );
  }, 30_000);
});
