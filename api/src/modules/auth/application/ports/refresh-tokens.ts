export abstract class RefreshTokens {
  /** Always the same token for the same session and rotation. */
  abstract issue(sessionId: string, rotation: number): string;

  abstract hash(token: string): string;

  /** The session the token names, which proves nothing, or null when malformed. */
  abstract sessionIdOf(token: string): string | null;

  /** Whether the token is genuine for a rotation from 0 to `latestRotation`. */
  abstract wasIssued(
    token: string,
    sessionId: string,
    latestRotation: number,
  ): boolean;
}
