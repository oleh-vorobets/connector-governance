import {
  type AuthPorts,
  createAuthPorts,
  openSession,
} from '../../../../../test/auth/auth-ports.js';
import { RefreshSession } from './refresh-session.js';

/** Holds the first reads until all have arrived, so none sees a save. */
function makeFirstReadsMeet({ sessions }: AuthPorts, expected: number): void {
  const read = sessions.findById.bind(sessions);
  let release: () => void;
  const allRead = new Promise<void>((resolve) => {
    release = resolve;
  });
  let reads = 0;
  vi.spyOn(sessions, 'findById').mockImplementation(async (id) => {
    const session = await read(id);
    reads += 1;
    if (reads === expected) release();
    await allRead;
    return session;
  });
}

describe('RefreshSession at the same moment', () => {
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

  it.each([2, 5])(
    'lets %i refreshes with one token all succeed with the same next token',
    async (count) => {
      makeFirstReadsMeet(ports, count);

      const pairs = await Promise.all(
        Array.from({ length: count }, () => refreshSession.execute(firstToken)),
      );

      expect(pairs.map(({ refreshToken }) => refreshToken)).toEqual(
        Array.from({ length: count }, () => 'refresh-token:session-1:1'),
      );
      expect(ports.sessions.all()).toMatchObject([
        { rotation: 1, revokedAt: null },
      ]);
      await expect(
        refreshSession.execute('refresh-token:session-1:1'),
      ).resolves.toMatchObject({ refreshToken: 'refresh-token:session-1:2' });
    },
  );
});
