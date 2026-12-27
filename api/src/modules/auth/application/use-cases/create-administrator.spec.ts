import {
  type AuthPorts,
  createAuthPorts,
} from '../../../../../test/auth/auth-ports.js';
import {
  InvalidCredentialsError,
  InvalidEmailError,
  InvalidSessionError,
  PasswordTooShortError,
} from '../../domain/auth-errors.js';
import { CreateAdministrator } from './create-administrator.js';
import { RefreshSession } from './refresh-session.js';
import { SignIn } from './sign-in.js';

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const password = 'correct horse battery';

describe('CreateAdministrator', () => {
  let ports: AuthPorts;
  let createAdministrator: CreateAdministrator;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime('2026-03-01T09:00:00.000Z');
    ports = createAuthPorts();
    createAdministrator = new CreateAdministrator(
      ports.administrators,
      ports.passwords,
    );
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('saves the normalised email and a hash instead of the password', async () => {
    await createAdministrator.execute({
      email: '  Admin@Example.TEST ',
      password,
    });

    const administrators = ports.administrators.all();
    expect(administrators).toEqual([
      {
        id: expect.stringMatching(UUID) as string,
        email: 'admin@example.test',
        passwordHash: expect.any(String) as string,
        createdAt: new Date('2026-03-01T09:00:00.000Z'),
      },
    ]);
    const passwordHash = administrators[0]?.passwordHash ?? '';
    expect(passwordHash).not.toContain(password);
    await expect(ports.passwords.matches(password, passwordHash)).resolves.toBe(
      true,
    );
  });

  it.each([
    ['12 letters', 'abcdefghijkl'],
    ['12 emoji', '\u{1F600}'.repeat(12)],
  ])('accepts a password of %s', async (_case, accepted) => {
    await createAdministrator.execute({
      email: 'admin@example.test',
      password: accepted,
    });

    expect(ports.administrators.all()).toHaveLength(1);
  });

  it.each([
    ['nothing', ''],
    ['11 letters', 'abcdefghijk'],
    ['6 emoji, which are 12 UTF-16 units', '\u{1F600}'.repeat(6)],
  ])('refuses a password of %s', async (_case, refused) => {
    await expect(
      createAdministrator.execute({
        email: 'admin@example.test',
        password: refused,
      }),
    ).rejects.toBeInstanceOf(PasswordTooShortError);

    expect(ports.administrators.all()).toEqual([]);
  });

  it.each([
    '',
    '   ',
    'not-an-email',
    'ad min@example.test',
    'admin@exam ple.test',
    'a\u0000@b.test',
  ])('refuses the malformed email %j', async (email) => {
    await expect(
      createAdministrator.execute({ email, password }),
    ).rejects.toBeInstanceOf(InvalidEmailError);

    expect(ports.administrators.all()).toEqual([]);
  });

  it('replaces the password and ends the sessions of an existing email', async () => {
    const signIn = new SignIn(
      ports.administrators,
      ports.sessions,
      ports.passwords,
      ports.accessTokens,
      ports.refreshTokens,
    );
    const refreshSession = new RefreshSession(
      ports.sessions,
      ports.accessTokens,
      ports.refreshTokens,
    );
    const email = 'admin@example.test';
    const newPassword = 'another long password';
    await createAdministrator.execute({ email, password });
    const { refreshToken } = await signIn.execute({ email, password });

    await createAdministrator.execute({
      email: ' ADMIN@example.test  ',
      password: newPassword,
    });

    await expect(refreshSession.execute(refreshToken)).rejects.toBeInstanceOf(
      InvalidSessionError,
    );
    await expect(signIn.execute({ email, password })).rejects.toBeInstanceOf(
      InvalidCredentialsError,
    );
    await expect(
      signIn.execute({ email, password: newPassword }),
    ).resolves.toHaveProperty('accessToken');
  });
});
