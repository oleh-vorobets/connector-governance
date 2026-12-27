import { createHash, timingSafeEqual } from 'node:crypto';
import { EnrollmentKey } from '../../../application/ports/enrollment-key.js';

export class SecretEnrollmentKey extends EnrollmentKey {
  private readonly digest: Buffer;

  constructor(key: string) {
    super();
    this.digest = sha256(key);
  }

  matches(candidate: string): boolean {
    // Digests have equal lengths, so the comparison does not reveal the key's.
    return timingSafeEqual(sha256(candidate), this.digest);
  }
}

function sha256(value: string): Buffer {
  return createHash('sha256').update(value).digest();
}
