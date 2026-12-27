import 'server-only';

/**
 * Seconds until the token expires, 0 when it has expired or cannot be read.
 * It does not verify the token: only the backend does.
 */
export function secondsLeft(accessToken: string | undefined): number {
  const expiresAt = readExpiry(accessToken);
  return expiresAt ? Math.max(0, expiresAt - Date.now() / 1000) : 0;
}

function readExpiry(token: string | undefined): number | undefined {
  try {
    const payload = Buffer.from(token?.split('.')[1] ?? '', 'base64url');
    const { exp } = JSON.parse(payload.toString()) as { exp?: unknown };
    return typeof exp === 'number' ? exp : undefined;
  } catch {
    return undefined;
  }
}
