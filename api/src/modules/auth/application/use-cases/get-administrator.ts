import type { Administrator } from '../../domain/administrator.js';
import { NotAuthenticatedError } from '../../domain/auth-errors.js';
import type { AdministratorRepository } from '../ports/administrator-repository.js';

export class GetAdministrator {
  constructor(private readonly administrators: AdministratorRepository) {}

  async execute(id: string): Promise<Administrator> {
    const administrator = await this.administrators.findById(id);
    if (!administrator) throw new NotAuthenticatedError();
    return administrator;
  }
}
