import {
  type AdministratorSession,
  judgeRefresh,
  rotateSession,
} from '../../domain/administrator-session.js';
import { InvalidSessionError } from '../../domain/auth-errors.js';
import type { AccessTokens } from '../ports/access-tokens.js';
import type { AdministratorSessionRepository } from '../ports/administrator-session-repository.js';
import type { RefreshTokens } from '../ports/refresh-tokens.js';
import type { TokenPair } from '../token-pair.js';

export class RefreshSession {
  constructor(
    private readonly sessions: AdministratorSessionRepository,
    private readonly accessTokens: AccessTokens,
    private readonly refreshTokens: RefreshTokens,
  ) {}

  async execute(refreshToken: string): Promise<TokenPair> {
    const sessionId = this.refreshTokens.sessionIdOf(refreshToken);
    const session = sessionId ? await this.sessions.findById(sessionId) : null;
    if (!session) throw new InvalidSessionError();

    const now = new Date();
    const tokenHash = this.refreshTokens.hash(refreshToken);
    switch (judgeRefresh(session, tokenHash, now)) {
      case 'rotate':
        // A parallel request got there first: this token is now the previous one.
        if (!(await this.rotate(session, now))) {
          return this.execute(refreshToken);
        }
        return this.tokensFor(session, session.rotation + 1);
      case 'repeat':
        return this.tokensFor(session, session.rotation);
      case 'revoke':
        await this.sessions.revoke(session.id, now);
        throw new InvalidSessionError();
      case 'unrecognized':
        // Only a genuine old token proves a leak. Anyone can make up a token
        // that names this session.
        if (this.wasIssued(refreshToken, session)) {
          await this.sessions.revoke(session.id, now);
        }
        throw new InvalidSessionError();
      case 'refuse':
        throw new InvalidSessionError();
    }
  }

  private wasIssued(token: string, session: AdministratorSession): boolean {
    return this.refreshTokens.wasIssued(token, session.id, session.rotation);
  }

  private rotate(session: AdministratorSession, now: Date): Promise<boolean> {
    const next = this.refreshTokens.issue(session.id, session.rotation + 1);
    return this.sessions.saveRotation(
      rotateSession(session, this.refreshTokens.hash(next), now),
    );
  }

  private async tokensFor(
    session: AdministratorSession,
    rotation: number,
  ): Promise<TokenPair> {
    return {
      accessToken: await this.accessTokens.issue({
        administratorId: session.administratorId,
        sessionId: session.id,
      }),
      refreshToken: this.refreshTokens.issue(session.id, rotation),
    };
  }
}
