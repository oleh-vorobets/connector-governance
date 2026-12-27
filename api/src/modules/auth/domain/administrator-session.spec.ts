import {
  type AdministratorSession,
  isSessionActive,
  judgeRefresh,
  rotateSession,
  startSession,
} from './administrator-session.js';

function rotatedSession(
  overrides: Partial<AdministratorSession> = {},
): AdministratorSession {
  return {
    id: 'session-1',
    administratorId: 'administrator-1',
    tokenHash: 'current-hash',
    previousTokenHash: 'previous-hash',
    rotation: 3,
    rotatedAt: new Date('2026-03-10T12:00:00.000Z'),
    expiresAt: new Date('2026-03-31T09:00:00.000Z'),
    revokedAt: null,
    ...overrides,
  };
}

describe('startSession', () => {
  it('starts an unrotated session that expires 30 days after sign-in', () => {
    const session = startSession({
      id: 'session-1',
      administratorId: 'administrator-1',
      tokenHash: 'first-hash',
      now: new Date('2026-03-01T09:00:00.000Z'),
    });

    expect(session).toEqual({
      id: 'session-1',
      administratorId: 'administrator-1',
      tokenHash: 'first-hash',
      previousTokenHash: null,
      rotation: 0,
      rotatedAt: new Date('2026-03-01T09:00:00.000Z'),
      expiresAt: new Date('2026-03-31T09:00:00.000Z'),
      revokedAt: null,
    });
  });
});

describe('rotateSession', () => {
  const now = new Date('2026-03-15T08:30:00.000Z');

  it('moves to the next token and keeps the original expiry', () => {
    expect(rotateSession(rotatedSession(), 'next-hash', now)).toEqual({
      id: 'session-1',
      administratorId: 'administrator-1',
      tokenHash: 'next-hash',
      previousTokenHash: 'current-hash',
      rotation: 4,
      rotatedAt: new Date('2026-03-15T08:30:00.000Z'),
      expiresAt: new Date('2026-03-31T09:00:00.000Z'),
      revokedAt: null,
    });
  });

  it('leaves the given session unchanged', () => {
    const session = rotatedSession();

    const next = rotateSession(session, 'next-hash', now);

    expect(next).not.toBe(session);
    expect(session).toEqual(rotatedSession());
  });
});

describe('isSessionActive', () => {
  const revokedAt = new Date('2026-03-10T12:00:05.000Z');

  it.each([
    ['before the expiry', null, '2026-03-31T08:59:59.999Z', true],
    ['at the expiry', null, '2026-03-31T09:00:00.000Z', false],
    ['after the expiry', null, '2026-04-02T09:00:00.000Z', false],
    ['once revoked', revokedAt, '2026-03-10T12:00:06.000Z', false],
  ])('judges a session %s', (_moment, revoked, now, active) => {
    const session = rotatedSession({ revokedAt: revoked });

    expect(isSessionActive(session, new Date(now))).toBe(active);
  });
});

describe('judgeRefresh', () => {
  it('rotates for the current token, long after the last rotation', () => {
    const now = new Date('2026-03-20T12:00:00.000Z');

    expect(judgeRefresh(rotatedSession(), 'current-hash', now)).toBe('rotate');
  });

  it.each([
    ['2 seconds before the rotation', '2026-03-10T11:59:58.000Z', 'repeat'],
    ['at the rotation', '2026-03-10T12:00:00.000Z', 'repeat'],
    ['30 000 ms after it', '2026-03-10T12:00:30.000Z', 'repeat'],
    ['30 001 ms after it', '2026-03-10T12:00:30.001Z', 'revoke'],
    ['days after it', '2026-03-20T12:00:00.000Z', 'revoke'],
  ])('judges the previous token %s', (_moment, now, verdict) => {
    expect(judgeRefresh(rotatedSession(), 'previous-hash', new Date(now))).toBe(
      verdict,
    );
  });

  it.each([
    ['a rotated session', 'previous-hash'],
    ['a session that was never rotated', null],
  ])(
    'does not recognize an unknown token for %s',
    (_session, previousTokenHash) => {
      const session = rotatedSession({ previousTokenHash });
      const now = new Date('2026-03-10T12:00:10.000Z');

      expect(judgeRefresh(session, 'unknown-hash', now)).toBe('unrecognized');
    },
  );

  it.each([
    ['current-hash', '2026-03-10T12:00:10.000Z'],
    ['previous-hash', '2026-03-10T12:00:10.000Z'],
    ['previous-hash', '2026-03-10T12:05:00.000Z'],
    ['unknown-hash', '2026-03-10T12:00:10.000Z'],
  ])('refuses %s of a revoked session at %s', (tokenHash, now) => {
    const session = rotatedSession({
      revokedAt: new Date('2026-03-10T12:00:05.000Z'),
    });

    expect(judgeRefresh(session, tokenHash, new Date(now))).toBe('refuse');
  });

  describe('around the expiry', () => {
    const session = rotatedSession({
      rotatedAt: new Date('2026-03-31T08:59:50.000Z'),
    });

    it('still rotates one millisecond before it', () => {
      const now = new Date('2026-03-31T08:59:59.999Z');

      expect(judgeRefresh(session, 'current-hash', now)).toBe('rotate');
    });

    it.each([
      ['current-hash', '2026-03-31T09:00:00.000Z'],
      ['previous-hash', '2026-03-31T09:00:00.000Z'],
      ['unknown-hash', '2026-03-31T09:00:00.000Z'],
      ['current-hash', '2026-04-02T09:00:00.000Z'],
      ['previous-hash', '2026-04-02T09:00:00.000Z'],
    ])('refuses %s at %s', (tokenHash, now) => {
      expect(judgeRefresh(session, tokenHash, new Date(now))).toBe('refuse');
    });
  });
});
