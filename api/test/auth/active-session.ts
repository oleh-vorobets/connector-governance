import { randomUUID } from 'node:crypto';
import { JwtAccessTokens } from '../../src/modules/auth/adapters/out/crypto/jwt-access-tokens.js';
import { startSession } from '../../src/modules/auth/domain/administrator-session.js';
import type { InMemoryAdministratorSessionRepository } from './in-memory-administrator-session-repository.js';

/** Stores an active session, also for an id without an administrator. */
export function storeActiveSession(
  sessions: InMemoryAdministratorSessionRepository,
  administratorId: string,
): { administratorId: string; sessionId: string } {
  const sessionId = randomUUID();
  sessions.put(
    startSession({
      id: sessionId,
      administratorId,
      tokenHash: `token-hash-${sessionId}`,
      now: new Date(),
    }),
  );
  return { administratorId, sessionId };
}

/** Returns a real access token of a new active session. */
export function issueAccessToken(
  sessions: InMemoryAdministratorSessionRepository,
  administratorId: string,
  jwtSecret: string,
): Promise<string> {
  return new JwtAccessTokens(jwtSecret).issue(
    storeActiveSession(sessions, administratorId),
  );
}
