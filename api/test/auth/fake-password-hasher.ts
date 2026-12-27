import { createHash, randomUUID } from 'node:crypto';
import { PasswordHasher } from '../../src/modules/auth/application/ports/password-hasher.js';

export class FakePasswordHasher extends PasswordHasher {
  hash(password: string): Promise<string> {
    return Promise.resolve(this.digest(password, randomUUID()));
  }

  matches(password: string, hash: string | null): Promise<boolean> {
    const salt = hash?.split(':')[0] ?? 'no-hash';
    return Promise.resolve(this.digest(password, salt) === hash);
  }

  private digest(password: string, salt: string): string {
    const digest = createHash('sha256').update(`${salt}:${password}`);
    return `${salt}:${digest.digest('hex')}`;
  }
}
