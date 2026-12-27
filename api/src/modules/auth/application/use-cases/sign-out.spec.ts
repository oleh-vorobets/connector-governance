import {
  type AuthPorts,
  createAuthPorts,
  openSession,
} from '../../../../../test/auth/auth-ports.js';
import { InvalidSessionError } from '../../domain/auth-errors.js';
import { RefreshSession } from './refresh-session.js';
import { SignOut } from './sign-out.js';

describe('SignOut', () => {
  let ports: AuthPorts;
  let signOut: SignOut;
  let refreshSession: RefreshSession;
  let currentToken: string;

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime('2026-03-01T09:00:00.000Z');
    ports = createAuthPorts();
    signOut = new SignOut(ports.sessions, ports.refreshTokens);
    refreshSession = new RefreshSession(
      ports.sessions,
      ports.accessTokens,
      ports.refreshTokens,
    );
    currentToken = openSession(ports, {
      id: 'session-1',
      administratorId: 'administrator-1',
    });
    for (let rotation = 1; rotation <= 3; rotation += 1) {
      ({ refreshToken: currentToken } =
        await refreshSession.execute(currentToken));
    }
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it.each([
    ['the current token', 3, '2026-03-01T09:00:10.000Z'],
    ['the previous token', 2, '2026-03-01T09:00:10.000Z'],
    ['the previous token an hour later', 2, '2026-03-01T10:00:00.000Z'],
    ['a token two rotations old', 1, '2026-03-01T09:00:10.000Z'],
    ['the first token', 0, '2026-03-01T10:00:00.000Z'],
  ])('ends the session of %s', async (_case, rotation, now) => {
    vi.setSystemTime(now);

    await signOut.execute(`refresh-token:session-1:${rotation}`);

    expect(ports.sessions.all()).toMatchObject([{ revokedAt: new Date(now) }]);
    await expect(refreshSession.execute(currentToken)).rejects.toBeInstanceOf(
      InvalidSessionError,
    );
  });

  it('leaves other sessions of the administrator open', async () => {
    const otherToken = openSession(ports, {
      id: 'session-2',
      administratorId: 'administrator-1',
    });

    await signOut.execute(currentToken);

    await expect(refreshSession.execute(otherToken)).resolves.toMatchObject({
      refreshToken: 'refresh-token:session-2:1',
    });
  });

  it.each([
    ['a forged token naming the session', 'refresh-token:session-1:forged'],
    ['a token of an unknown session', 'refresh-token:session-2:0'],
    ['a malformed token', 'malformed'],
  ])('accepts %s and changes nothing', async (_case, token) => {
    const stored = ports.sessions.all();

    await expect(signOut.execute(token)).resolves.toBeUndefined();

    expect(ports.sessions.all()).toEqual(stored);
  });
});
