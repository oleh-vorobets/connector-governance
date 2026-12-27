import { createHash } from 'node:crypto';
import { HmacRefreshTokens } from './hmac-refresh-tokens.js';

const secret = 'fake-secret-for-tests-only-0123456789';
const otherSecret = 'another-fake-secret-for-tests-9876543210';
const sessionId = '3f0c6c1e-5a55-4a0e-9a53-0d6f5f1f7a11';
const otherSessionId = '8b1d2f7c-90ab-4c3d-8e21-6a7f5b4c3d2e';

describe('HmacRefreshTokens', () => {
  const tokens = new HmacRefreshTokens(secret);

  it('issues the same token for the same session and rotation', () => {
    const token = tokens.issue(sessionId, 3);

    expect(tokens.issue(sessionId, 3)).toBe(token);
    expect(new HmacRefreshTokens(secret).issue(sessionId, 3)).toBe(token);
  });

  it('issues the session id and 32 bytes as base64url', () => {
    const [id, hmac, ...rest] = tokens.issue(sessionId, 0).split('.');

    expect(id).toBe(sessionId);
    expect(hmac).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(Buffer.from(hmac ?? '', 'base64url')).toHaveLength(32);
    expect(rest).toEqual([]);
  });

  it('issues another token for another session, rotation, or secret', () => {
    const issued = [
      tokens.issue(sessionId, 0),
      tokens.issue(sessionId, 1),
      tokens.issue(otherSessionId, 0),
      new HmacRefreshTokens(otherSecret).issue(sessionId, 0),
    ];

    expect(new Set(issued).size).toBe(4);
  });

  it('hashes a token with SHA-256 as lower-case hex', () => {
    const token = tokens.issue(sessionId, 0);
    const expected = createHash('sha256').update(token).digest('hex');

    expect(tokens.hash(token)).toBe(expected);
  });

  describe('sessionIdOf', () => {
    const hmac = 'A'.repeat(43);

    it('answers the id in an issued token', () => {
      expect(tokens.sessionIdOf(tokens.issue(sessionId, 3))).toBe(sessionId);
    });

    it('answers the id a forged token claims', () => {
      expect(tokens.sessionIdOf(`${sessionId}.${hmac}`)).toBe(sessionId);
    });

    it.each([
      ['nothing', ''],
      ['only an HMAC', hmac],
      ['only an id', sessionId],
      ['no dot', `${sessionId}${hmac}`],
      ['an id that is not a uuid', `session-1.${hmac}`],
      ['an upper-case uuid', `${sessionId.toUpperCase()}.${hmac}`],
      ['an HMAC of 42 characters', `${sessionId}.${'A'.repeat(42)}`],
      ['an HMAC of 44 characters', `${sessionId}.${'A'.repeat(44)}`],
      ['an HMAC with other characters', `${sessionId}.${'+'.repeat(43)}`],
      ['a third part', `${sessionId}.${hmac}.${hmac}`],
      ['a line break at the end', `${sessionId}.${hmac}\n`],
    ])('answers null to %s', (_case, token) => {
      expect(tokens.sessionIdOf(token)).toBeNull();
    });
  });

  describe('wasIssued', () => {
    it.each([0, 1, 2, 3])('recognizes rotation %i of 3', (rotation) => {
      const token = tokens.issue(sessionId, rotation);

      expect(tokens.wasIssued(token, sessionId, 3)).toBe(true);
    });

    const token = tokens.issue(sessionId, 1);
    const [id, hmac = ''] = token.split('.');
    const changed = `${hmac.startsWith('A') ? 'B' : 'A'}${hmac.slice(1)}`;

    it.each([
      ['a later rotation', tokens.issue(sessionId, 4)],
      ['another session', tokens.issue(otherSessionId, 1)],
      [
        'another secret',
        new HmacRefreshTokens(otherSecret).issue(sessionId, 1),
      ],
      ['a changed HMAC', `${id}.${changed}`],
      ['a shortened HMAC', token.slice(0, -1)],
      ['the HMAC of another session', `${otherSessionId}.${hmac}`],
    ])('does not recognize a token with %s', (_case, unknown) => {
      expect(tokens.wasIssued(unknown, sessionId, 3)).toBe(false);
    });
  });
});
