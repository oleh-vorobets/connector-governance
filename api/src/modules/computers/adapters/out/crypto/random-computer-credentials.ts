import { createHash, randomBytes } from 'node:crypto';
import {
  ComputerCredentials,
  type IssuedCredential,
} from '../../../application/ports/computer-credentials.js';

export class RandomComputerCredentials extends ComputerCredentials {
  issue(): IssuedCredential {
    const credential = randomBytes(32).toString('base64url');
    return { credential, hash: this.hash(credential) };
  }

  hash(credential: string): string {
    return createHash('sha256').update(credential).digest('hex');
  }
}
