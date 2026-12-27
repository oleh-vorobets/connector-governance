import { InvalidEmailError } from '../../domain/auth-errors.js';
import { normalizeEmail } from '../../domain/email.js';
import { assertPasswordLength } from '../../domain/password.js';
import type { AdministratorRepository } from '../ports/administrator-repository.js';
import type { PasswordHasher } from '../ports/password-hasher.js';

export class CreateAdministrator {
  constructor(
    private readonly administrators: AdministratorRepository,
    private readonly passwords: PasswordHasher,
  ) {}

  async execute(input: { email: string; password: string }): Promise<void> {
    const email = normalizeEmail(input.email);
    if (!email) throw new InvalidEmailError();
    assertPasswordLength(input.password);

    await this.administrators.save({
      id: crypto.randomUUID(),
      email,
      passwordHash: await this.passwords.hash(input.password),
      createdAt: new Date(),
    });
  }
}
