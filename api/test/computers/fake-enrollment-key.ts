import { EnrollmentKey } from '../../src/modules/computers/application/ports/enrollment-key.js';

export class FakeEnrollmentKey extends EnrollmentKey {
  constructor(private readonly key: string) {
    super();
  }

  matches(candidate: string): boolean {
    return candidate === this.key;
  }
}
