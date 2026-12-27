import { createHash } from 'node:crypto';
import { RefreshTokens } from '../../src/modules/auth/application/ports/refresh-tokens.js';

export class FakeRefreshTokens extends RefreshTokens {
  issue(sessionId: string, rotation: number): string {
    return `refresh-token:${sessionId}:${rotation}`;
  }

  hash(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  sessionIdOf(token: string): string | null {
    return /^refresh-token:([^:]+):[^:]+$/.exec(token)?.[1] ?? null;
  }

  wasIssued(token: string, sessionId: string, latestRotation: number): boolean {
    const rotations = Array.from({ length: latestRotation + 1 }, (_, i) => i);
    return rotations.some(
      (rotation) => this.issue(sessionId, rotation) === token,
    );
  }
}
