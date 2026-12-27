import {
  type AuthPorts,
  createAuthPorts,
} from '../../../../../test/auth/auth-ports.js';
import { InvalidCredentialsError } from '../../domain/auth-errors.js';
import { SignIn } from './sign-in.js';

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const password = 'correct horse battery';

describe('SignIn', () => {
  let ports: AuthPorts;
  let signIn: SignIn;

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime('2026-03-01T09:00:00.000Z');
    ports = createAuthPorts();
    signIn = new SignIn(
      ports.administrators,
      ports.sessions,
      ports.passwords,
      ports.accessTokens,
      ports.refreshTokens,
    );
    await ports.administrators.save({
      id: 'administrator-1',
      email: 'admin@example.test',
      passwordHash: await ports.passwords.hash(password),
      createdAt: new Date('2026-01-05T10:00:00.000Z'),
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('stores a new 30-day session with only the hash of its refresh token', async () => {
    const { refreshToken } = await signIn.execute({
      email: 'admin@example.test',
      password,
    });

    const sessions = ports.sessions.all();
    expect(sessions).toEqual([
      {
        id: expect.stringMatching(UUID) as string,
        administratorId: 'administrator-1',
        tokenHash: ports.refreshTokens.hash(refreshToken),
        previousTokenHash: null,
        rotation: 0,
        rotatedAt: new Date('2026-03-01T09:00:00.000Z'),
        expiresAt: new Date('2026-03-31T09:00:00.000Z'),
        revokedAt: null,
      },
    ]);
    expect(JSON.stringify(sessions)).not.toContain(refreshToken);
  });

  it('returns the tokens of that administrator and session', async () => {
    const tokens = await signIn.execute({
      email: 'admin@example.test',
      password,
    });

    const [session] = ports.sessions.all();
    expect(tokens.refreshToken).toBe(`refresh-token:${session?.id}:0`);
    await expect(
      ports.accessTokens.verify(tokens.accessToken),
    ).resolves.toEqual({
      administratorId: 'administrator-1',
      sessionId: session?.id,
    });
  });

  it('starts a separate session for each sign-in', async () => {
    const credentials = { email: 'admin@example.test', password };

    const first = await signIn.execute(credentials);
    const second = await signIn.execute(credentials);

    expect(second.refreshToken).not.toBe(first.refreshToken);
    expect(ports.sessions.all()).toHaveLength(2);
  });

  it('matches the email without regard to case or surrounding spaces', async () => {
    const { accessToken } = await signIn.execute({
      email: '  Admin@Example.TEST ',
      password,
    });

    await expect(ports.accessTokens.verify(accessToken)).resolves.toMatchObject(
      { administratorId: 'administrator-1' },
    );
  });

  it('refuses a password that is replaced while it is being checked', async () => {
    const matches = ports.passwords.matches.bind(ports.passwords);
    vi.spyOn(ports.passwords, 'matches').mockImplementation(
      async (attempt, hash) => {
        const matched = await matches(attempt, hash);
        await ports.administrators.save({
          id: 'another-id',
          email: 'admin@example.test',
          passwordHash: await ports.passwords.hash('another long password'),
          createdAt: new Date(),
        });
        return matched;
      },
    );

    await expect(
      signIn.execute({ email: 'admin@example.test', password }),
    ).rejects.toBeInstanceOf(InvalidCredentialsError);

    const open = ports.sessions.all().filter(({ revokedAt }) => !revokedAt);
    expect(open).toEqual([]);
  });

  const refusals = [
    ['a wrong password', 'admin@example.test', 'wrong horse battery'],
    ['an unknown email', 'nobody@example.test', password],
    ['an empty email', '', password],
    ['an email without @', 'not-an-email', password],
    ['an email with a null character', 'a\u0000@b.test', password],
  ] as const;

  it.each(refusals)('refuses %s', async (_case, email, attempt) => {
    await expect(
      signIn.execute({ email, password: attempt }),
    ).rejects.toBeInstanceOf(InvalidCredentialsError);
    expect(ports.sessions.all()).toEqual([]);
  });

  it('gives the same message for every refusal', async () => {
    const messages = await Promise.all(
      refusals.map(([, email, attempt]) =>
        signIn.execute({ email, password: attempt }).then(
          () => 'signed in',
          (error: Error) => error.message,
        ),
      ),
    );

    expect(new Set(messages).size).toBe(1);
    expect(messages).not.toContain('signed in');
  });

  it.each(['nobody@example.test', '', 'not-an-email', 'a\u0000@b.test'])(
    'spends the time of a password check on %j',
    async (email) => {
      const matches = vi.spyOn(ports.passwords, 'matches');

      await expect(signIn.execute({ email, password })).rejects.toThrow(
        InvalidCredentialsError,
      );

      expect(matches.mock.calls).toEqual([[password, null]]);
    },
  );

  it.each(['', 'not-an-email', 'a\u0000@b.test'])(
    'never looks up the malformed email %j',
    async (email) => {
      const findByEmail = vi.spyOn(ports.administrators, 'findByEmail');

      await expect(signIn.execute({ email, password })).rejects.toThrow(
        InvalidCredentialsError,
      );

      expect(findByEmail).not.toHaveBeenCalled();
    },
  );
});
