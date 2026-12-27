import { isSessionActive } from '../../domain/administrator-session.js';
import { NotAuthenticatedError } from '../../domain/auth-errors.js';
import type { AccessTokens } from '../ports/access-tokens.js';
import type { AdministratorSessionRepository } from '../ports/administrator-session-repository.js';

export class AuthenticateAdministrator {
  constructor(
    private readonly accessTokens: AccessTokens,
    private readonly sessions: AdministratorSessionRepository,
  ) {}

  async execute(accessToken: string): Promise<{ id: string }> {
    const subject = await this.accessTokens.verify(accessToken);
    if (!subject) throw new NotAuthenticatedError();

    const session = await this.sessions.findById(subject.sessionId);
    if (
      session?.administratorId !== subject.administratorId ||
      !isSessionActive(session, new Date())
    ) {
      throw new NotAuthenticatedError();
    }
    return { id: subject.administratorId };
  }
}
