import {
  type AuthPorts,
  createAuthPorts,
  openSession,
} from '../../../../../test/auth/auth-ports.js';
import { InvalidSessionError } from '../../domain/auth-errors.js';
import { RefreshSession } from './refresh-session.js';

describe('RefreshSession with a used or forged token', () => {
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

  async function expectRefusal(refreshToken: string): Promise<void> {
    await expect(refreshSession.execute(refreshToken)).rejects.toBeInstanceOf(
      InvalidSessionError,
    );
  }

  it('revokes the session when the previous token is used after 30 seconds', async () => {
    const { refreshToken: currentToken } =
      await refreshSession.execute(firstToken);
    vi.setSystemTime('2026-03-01T09:00:31.000Z');

    await expectRefusal(firstToken);

    await expectRefusal(currentToken);
    expect(ports.sessions.all()).toMatchObject([
      { rotation: 1, revokedAt: new Date('2026-03-01T09:00:31.000Z') },
    ]);
  });

  it.each([2, 3])(
    'revokes the session at once when a token %i rotations old is used',
    async (rotations) => {
      let currentToken = firstToken;
      for (let count = 0; count < rotations; count += 1) {
        ({ refreshToken: currentToken } =
          await refreshSession.execute(currentToken));
      }
      vi.setSystemTime('2026-03-01T09:00:05.000Z');

      await expectRefusal(firstToken);

      await expectRefusal(currentToken);
      expect(ports.sessions.all()).toMatchObject([
        {
          rotation: rotations,
          revokedAt: new Date('2026-03-01T09:00:05.000Z'),
        },
      ]);
    },
  );

  it.each([
    ['a forged token naming the session', 'refresh-token:session-1:forged'],
    ['a token of an unknown session', 'refresh-token:session-2:0'],
    ['a malformed token', 'malformed'],
  ])('refuses %s and leaves the session alone', async (_case, token) => {
    const { refreshToken: currentToken } =
      await refreshSession.execute(firstToken);
    const stored = ports.sessions.all();

    await expectRefusal(token);

    expect(ports.sessions.all()).toEqual(stored);
    await expect(refreshSession.execute(currentToken)).resolves.toMatchObject({
      refreshToken: 'refresh-token:session-1:2',
    });
  });
});
