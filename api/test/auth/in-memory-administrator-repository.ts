import { AdministratorRepository } from '../../src/modules/auth/application/ports/administrator-repository.js';
import type { Administrator } from '../../src/modules/auth/domain/administrator.js';
import type { InMemoryAdministratorSessionRepository } from './in-memory-administrator-session-repository.js';

export class InMemoryAdministratorRepository extends AdministratorRepository {
  private readonly stored = new Map<string, Administrator>();

  constructor(
    private readonly sessions: InMemoryAdministratorSessionRepository,
  ) {
    super();
  }

  findByEmail(email: string): Promise<Administrator | null> {
    const administrator = this.stored.get(email);
    return Promise.resolve(
      administrator ? structuredClone(administrator) : null,
    );
  }

  findById(id: string): Promise<Administrator | null> {
    const administrator = this.all().find((candidate) => candidate.id === id);
    return Promise.resolve(administrator ?? null);
  }

  save(administrator: Administrator): Promise<void> {
    const existing = this.stored.get(administrator.email);
    if (existing) {
      existing.passwordHash = administrator.passwordHash;
      this.sessions.setPasswordHash(existing.id, administrator.passwordHash);
      this.sessions.revokeAllOf(existing.id, new Date());
    } else {
      this.stored.set(administrator.email, structuredClone(administrator));
      this.sessions.setPasswordHash(
        administrator.id,
        administrator.passwordHash,
      );
    }
    return Promise.resolve();
  }

  all(): Administrator[] {
    return structuredClone([...this.stored.values()]);
  }
}
