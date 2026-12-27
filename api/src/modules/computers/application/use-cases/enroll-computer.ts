import { WrongEnrollmentKeyError } from '../../domain/computer-errors.js';
import type { Platform } from '../../domain/computer.js';
import type { Clock } from '../ports/clock.js';
import type { ComputerCredentials } from '../ports/computer-credentials.js';
import type { ComputerRepository } from '../ports/computer-repository.js';
import type { EnrollmentKey } from '../ports/enrollment-key.js';

export class EnrollComputer {
  constructor(
    private readonly computers: ComputerRepository,
    private readonly enrollmentKey: EnrollmentKey,
    private readonly credentials: ComputerCredentials,
    private readonly clock: Clock,
  ) {}

  async execute(input: {
    enrollmentKey: string;
    machineId: string;
    name: string;
    platform: Platform;
    agentVersion: string;
  }): Promise<{ computerId: string; credential: string }> {
    if (!this.enrollmentKey.matches(input.enrollmentKey)) {
      throw new WrongEnrollmentKeyError();
    }

    const { machineId, name, platform, agentVersion } = input;
    const { credential, hash } = this.credentials.issue();
    const computerId = await this.computers.enroll({
      id: crypto.randomUUID(),
      machineId,
      name,
      platform,
      agentVersion,
      credentialHash: hash,
      enrolledAt: this.clock.now(),
    });
    return { computerId, credential };
  }
}
