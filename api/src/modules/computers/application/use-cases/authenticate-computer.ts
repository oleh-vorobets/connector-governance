import { UnknownCredentialError } from '../../domain/computer-errors.js';
import type { ComputerCredentials } from '../ports/computer-credentials.js';
import type {
  AuthenticatedComputer,
  ComputerRepository,
} from '../ports/computer-repository.js';

export class AuthenticateComputer {
  constructor(
    private readonly computers: ComputerRepository,
    private readonly credentials: ComputerCredentials,
  ) {}

  async execute(credential: string): Promise<AuthenticatedComputer> {
    const credentialHash = this.credentials.hash(credential);
    const id = await this.computers.findIdByCredentialHash(credentialHash);
    if (!id) throw new UnknownCredentialError();
    return { id, credentialHash };
  }
}
