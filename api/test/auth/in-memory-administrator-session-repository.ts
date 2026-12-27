import { AdministratorSessionRepository } from '../../src/modules/auth/application/ports/administrator-session-repository.js';
import type { AdministratorSession } from '../../src/modules/auth/domain/administrator-session.js';

export class InMemoryAdministratorSessionRepository extends AdministratorSessionRepository {
  private readonly stored = new Map<string, AdministratorSession>();
  private readonly passwordHashes = new Map<string, string>();

  findById(id: string): Promise<AdministratorSession | null> {
    const session = this.stored.get(id);
    return Promise.resolve(session ? structuredClone(session) : null);
  }

  add(
    session: AdministratorSession,
    verifiedPasswordHash: string,
  ): Promise<boolean> {
    const currentHash = this.passwordHashes.get(session.administratorId);
    if (currentHash !== verifiedPasswordHash) return Promise.resolve(false);
    this.put(session);
    return Promise.resolve(true);
  }

  /** Stores a session as it is, without an administrator behind it. */
  put(session: AdministratorSession): void {
    this.stored.set(session.id, structuredClone(session));
  }

  /** The administrator repository reports every saved password here. */
  setPasswordHash(administratorId: string, passwordHash: string): void {
    this.passwordHashes.set(administratorId, passwordHash);
  }

  saveRotation(session: AdministratorSession): Promise<boolean> {
    const current = this.stored.get(session.id);
    if (
      !current ||
      current.revokedAt ||
      current.rotation !== session.rotation - 1
    ) {
      return Promise.resolve(false);
    }
    this.stored.set(session.id, structuredClone(session));
    return Promise.resolve(true);
  }

  revoke(id: string, now: Date): Promise<void> {
    this.revokeWhere((session) => session.id === id, now);
    return Promise.resolve();
  }

  revokeAllOf(administratorId: string, now: Date): void {
    this.revokeWhere(
      (session) => session.administratorId === administratorId,
      now,
    );
  }

  all(): AdministratorSession[] {
    return structuredClone([...this.stored.values()]);
  }

  private revokeWhere(
    matches: (session: AdministratorSession) => boolean,
    now: Date,
  ): void {
    for (const session of this.stored.values()) {
      if (matches(session)) session.revokedAt ??= now;
    }
  }
}
