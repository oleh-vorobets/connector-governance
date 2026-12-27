import {
  type AuthPorts,
  createAuthPorts,
  openSession,
} from '../../../../../test/auth/auth-ports.js';
import { InvalidSessionError } from '../../domain/auth-errors.js';
import { RefreshSession } from './refresh-session.js';

const subject = { administratorId: 'administrator-1', sessionId: 'session-1' };

describe('RefreshSession', () => {
  let ports: AuthPorts;
  let refreshSession: RefreshSession;
  let firstToken: string;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime('2026-03-01T09:00:00.000Z');
    ports = createAuthPorts();
    refreshSession = new RefreshSession(
      ports.sessions,
      ports.accessTokens,
      ports.refreshTokens,
    );
    firstToken = openSession(ports, {
      id: 'session-1',
      administratorId: 'administrator-1',
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('moves the session of the current token to its next rotation', async () => {
    vi.setSystemTime('2026-03-02T14:00:00.000Z');

    const tokens = await refreshSession.execute(firstToken);

    expect(tokens.refreshToken).toBe('refresh-token:session-1:1');
    await expect(
      ports.accessTokens.verify(tokens.accessToken),
    ).resolves.toEqual(subject);
    expect(ports.sessions.all()).toEqual([
      {
        id: 'session-1',
        administratorId: 'administrator-1',
        tokenHash: ports.refreshTokens.hash('refresh-token:session-1:1'),
        previousTokenHash: ports.refreshTokens.hash(
          'refresh-token:session-1:0',
        ),
        rotation: 1,
        rotatedAt: new Date('2026-03-02T14:00:00.000Z'),
        expiresAt: new Date('2026-03-31T09:00:00.000Z'),
        revokedAt: null,
      },
    ]);
  });

  it('accepts the token it returned for the next refresh', async () => {
    const { refreshToken } = await refreshSession.execute(firstToken);

    await expect(refreshSession.execute(refreshToken)).resolves.toMatchObject({
      refreshToken: 'refresh-token:session-1:2',
    });
  });

  it('repeats the current refresh token for the previous one within 30 seconds', async () => {
    const rotated = await refreshSession.execute(firstToken);
    const stored = ports.sessions.all();
    vi.setSystemTime('2026-03-01T09:00:29.000Z');

    const repeated = await refreshSession.execute(firstToken);

    expect(repeated.refreshToken).toBe('refresh-token:session-1:1');
    expect(repeated.accessToken).not.toBe(rotated.accessToken);
    await expect(
      ports.accessTokens.verify(repeated.accessToken),
    ).resolves.toEqual(subject);
    expect(ports.sessions.all()).toEqual(stored);
  });

  it('refuses an expired session', async () => {
    vi.setSystemTime('2026-03-31T09:00:00.000Z');

    await expect(refreshSession.execute(firstToken)).rejects.toBeInstanceOf(
      InvalidSessionError,
    );
  });

  it('does not extend the session', async () => {
    vi.setSystemTime('2026-03-31T08:59:00.000Z');
    const { refreshToken } = await refreshSession.execute(firstToken);
    vi.setSystemTime('2026-03-31T09:00:00.000Z');

    await expect(refreshSession.execute(refreshToken)).rejects.toBeInstanceOf(
      InvalidSessionError,
    );
  });
});
