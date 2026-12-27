import type { AdministratorSession } from '../../domain/administrator-session.js';

export abstract class AdministratorSessionRepository {
  abstract findById(id: string): Promise<AdministratorSession | null>;

  /**
   * Answers false and stores nothing when the administrator's password hash is
   * no longer the one that was verified.
   */
  abstract add(
    session: AdministratorSession,
    verifiedPasswordHash: string,
  ): Promise<boolean>;

  /**
   * Stores a rotated session. Answers false and stores nothing when the session
   * was rotated or revoked since it was read.
   */
  abstract saveRotation(session: AdministratorSession): Promise<boolean>;

  abstract revoke(id: string, now: Date): Promise<void>;
}
