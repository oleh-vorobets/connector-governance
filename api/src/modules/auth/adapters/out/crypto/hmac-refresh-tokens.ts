import { createHash, createHmac, hkdfSync, timingSafeEqual } from 'node:crypto';
import { RefreshTokens } from '../../../application/ports/refresh-tokens.js';

const TOKEN =
  /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.[\w-]{43}$/;

export class HmacRefreshTokens extends RefreshTokens {
  private readonly key: Buffer;

  constructor(secret: string) {
    super();
    // A key of its own, because the same secret also signs access tokens.
    this.key = Buffer.from(
      hkdfSync('sha256', secret, '', 'administrator-refresh-token', 32),
    );
  }

  issue(sessionId: string, rotation: number): string {
    const hmac = createHmac('sha256', this.key)
      .update(`${sessionId}.${rotation}`)
      .digest('base64url');
    return `${sessionId}.${hmac}`;
  }

  hash(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  sessionIdOf(token: string): string | null {
    return TOKEN.exec(token)?.[1] ?? null;
  }

  wasIssued(token: string, sessionId: string, latestRotation: number): boolean {
    const given = Buffer.from(token);
    // The newest first, because a token in use is almost always recent.
    for (let rotation = latestRotation; rotation >= 0; rotation -= 1) {
      const issued = Buffer.from(this.issue(sessionId, rotation));
      if (given.length === issued.length && timingSafeEqual(given, issued)) {
        return true;
      }
    }
    return false;
  }
}
