import { createHash } from 'node:crypto';
import {
  ComputerCredentials,
  type IssuedCredential,
} from '../../src/modules/computers/application/ports/computer-credentials.js';

export class FakeComputerCredentials extends ComputerCredentials {
  private issued = 0;

  issue(): IssuedCredential {
    this.issued += 1;
    const credential = `credential-${this.issued}`;
    return { credential, hash: this.hash(credential) };
  }

  hash(credential: string): string {
    return createHash('sha256').update(credential).digest('hex');
  }
}
