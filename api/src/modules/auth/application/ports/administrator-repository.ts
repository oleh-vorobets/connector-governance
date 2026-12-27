import type { Administrator } from '../../domain/administrator.js';

export abstract class AdministratorRepository {
  abstract findByEmail(email: string): Promise<Administrator | null>;

  abstract findById(id: string): Promise<Administrator | null>;

  /**
   * Creates the administrator. For an existing email, replaces only the
   * password hash and revokes the open sessions, both or neither.
   */
  abstract save(administrator: Administrator): Promise<void>;
}
