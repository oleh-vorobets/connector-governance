import {
  AccessTokens,
  type AccessTokenSubject,
} from '../../src/modules/auth/application/ports/access-tokens.js';

export class FakeAccessTokens extends AccessTokens {
  private readonly issued = new Map<string, AccessTokenSubject>();

  issue(subject: AccessTokenSubject): Promise<string> {
    const token = `access-token-${this.issued.size + 1}`;
    this.issued.set(token, structuredClone(subject));
    return Promise.resolve(token);
  }

  verify(token: string): Promise<AccessTokenSubject | null> {
    return Promise.resolve(this.issued.get(token) ?? null);
  }
}
