const SESSION_LIFETIME_MS = 30 * 24 * 60 * 60 * 1000;
const PREVIOUS_TOKEN_GRACE_MS = 30 * 1000;

export interface AdministratorSession {
  id: string;
  administratorId: string;
  tokenHash: string;
  previousTokenHash: string | null;
  rotation: number;
  rotatedAt: Date;
  expiresAt: Date;
  revokedAt: Date | null;
}

export type RefreshVerdict =
  'rotate' | 'repeat' | 'revoke' | 'refuse' | 'unrecognized';

export function startSession(input: {
  id: string;
  administratorId: string;
  tokenHash: string;
  now: Date;
}): AdministratorSession {
  const { id, administratorId, tokenHash, now } = input;
  return {
    id,
    administratorId,
    tokenHash,
    previousTokenHash: null,
    rotation: 0,
    rotatedAt: now,
    expiresAt: new Date(now.getTime() + SESSION_LIFETIME_MS),
    revokedAt: null,
  };
}

export function rotateSession(
  session: AdministratorSession,
  nextTokenHash: string,
  now: Date,
): AdministratorSession {
  return {
    ...session,
    tokenHash: nextTokenHash,
    previousTokenHash: session.tokenHash,
    rotation: session.rotation + 1,
    rotatedAt: now,
  };
}

export function isSessionActive(
  session: AdministratorSession,
  now: Date,
): boolean {
  return !session.revokedAt && now < session.expiresAt;
}

export function judgeRefresh(
  session: AdministratorSession,
  tokenHash: string,
  now: Date,
): RefreshVerdict {
  if (!isSessionActive(session, now)) return 'refuse';
  if (tokenHash === session.tokenHash) return 'rotate';
  if (tokenHash !== session.previousTokenHash) return 'unrecognized';

  const sinceRotation = now.getTime() - session.rotatedAt.getTime();
  return sinceRotation <= PREVIOUS_TOKEN_GRACE_MS ? 'repeat' : 'revoke';
}
