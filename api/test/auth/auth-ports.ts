import { startSession } from '../../src/modules/auth/domain/administrator-session.js';
import { FakeAccessTokens } from './fake-access-tokens.js';
import { FakePasswordHasher } from './fake-password-hasher.js';
import { FakeRefreshTokens } from './fake-refresh-tokens.js';
import { InMemoryAdministratorRepository } from './in-memory-administrator-repository.js';
import { InMemoryAdministratorSessionRepository } from './in-memory-administrator-session-repository.js';

export function createAuthPorts() {
  const sessions = new InMemoryAdministratorSessionRepository();
  return {
    administrators: new InMemoryAdministratorRepository(sessions),
    sessions,
    passwords: new FakePasswordHasher(),
    accessTokens: new FakeAccessTokens(),
    refreshTokens: new FakeRefreshTokens(),
  };
}

export type AuthPorts = ReturnType<typeof createAuthPorts>;

/** Stores an unrotated session started now and returns its refresh token. */
export function openSession(
  { sessions, refreshTokens }: AuthPorts,
  { id, administratorId }: { id: string; administratorId: string },
): string {
  const refreshToken = refreshTokens.issue(id, 0);
  const tokenHash = refreshTokens.hash(refreshToken);
  sessions.put(
    startSession({ id, administratorId, tokenHash, now: new Date() }),
  );
  return refreshToken;
}
