import { startSession } from '../../domain/administrator-session.js';
import { InvalidCredentialsError } from '../../domain/auth-errors.js';
import { normalizeEmail } from '../../domain/email.js';
import type { AccessTokens } from '../ports/access-tokens.js';
import type { AdministratorRepository } from '../ports/administrator-repository.js';
import type { AdministratorSessionRepository } from '../ports/administrator-session-repository.js';
import type { PasswordHasher } from '../ports/password-hasher.js';
import type { RefreshTokens } from '../ports/refresh-tokens.js';
import type { TokenPair } from '../token-pair.js';

export class SignIn {
  constructor(
    private readonly administrators: AdministratorRepository,
    private readonly sessions: AdministratorSessionRepository,
    private readonly passwords: PasswordHasher,
    private readonly accessTokens: AccessTokens,
    private readonly refreshTokens: RefreshTokens,
  ) {}

  async execute(input: {
    email: string;
    password: string;
  }): Promise<TokenPair> {
    const email = normalizeEmail(input.email);
    const administrator = email
      ? await this.administrators.findByEmail(email)
      : null;
    // Checked even without an administrator, so the response time does not
    // reveal which emails exist.
    const matches = await this.passwords.matches(
      input.password,
      administrator?.passwordHash ?? null,
    );
    if (!administrator || !matches) throw new InvalidCredentialsError();

    const id = crypto.randomUUID();
    const refreshToken = this.refreshTokens.issue(id, 0);
    const stored = await this.sessions.add(
      startSession({
        id,
        administratorId: administrator.id,
        tokenHash: this.refreshTokens.hash(refreshToken),
        now: new Date(),
      }),
      administrator.passwordHash,
    );
    // The password was replaced while it was being checked.
    if (!stored) throw new InvalidCredentialsError();

    return {
      accessToken: await this.accessTokens.issue({
        administratorId: administrator.id,
        sessionId: id,
      }),
      refreshToken,
    };
  }
}
