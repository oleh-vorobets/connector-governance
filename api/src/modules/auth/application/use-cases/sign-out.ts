import type { AdministratorSessionRepository } from '../ports/administrator-session-repository.js';
import type { RefreshTokens } from '../ports/refresh-tokens.js';

export class SignOut {
  constructor(
    private readonly sessions: AdministratorSessionRepository,
    private readonly refreshTokens: RefreshTokens,
  ) {}

  async execute(refreshToken: string): Promise<void> {
    const sessionId = this.refreshTokens.sessionIdOf(refreshToken);
    const session = sessionId ? await this.sessions.findById(sessionId) : null;
    if (
      session &&
      this.refreshTokens.wasIssued(refreshToken, session.id, session.rotation)
    ) {
      await this.sessions.revoke(session.id, new Date());
    }
  }
}
