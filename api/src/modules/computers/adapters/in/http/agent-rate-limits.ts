import { Inject, Injectable } from '@nestjs/common';
import {
  minutes,
  ThrottlerException,
  ThrottlerStorage,
} from '@nestjs/throttler';

const CHECK_INS_PER_COMPUTER = 30;
// Every computer of an office can share one address, so these are generous.
const REFUSED_ENROLLMENTS_PER_ADDRESS = 600;
const UNKNOWN_CREDENTIALS_PER_ADDRESS = 600;

/** Agent routes skip the general limit, which counts requests per address. */
@Injectable()
export class AgentRateLimits {
  constructor(
    @Inject(ThrottlerStorage) private readonly storage: ThrottlerStorage,
  ) {}

  countCheckIn(computerId: string): Promise<void> {
    return this.count('agent-check-in', computerId, CHECK_INS_PER_COMPUTER);
  }

  countRefusedEnrollment(address: string): Promise<void> {
    return this.count(
      'agent-refused-enrollment',
      address,
      REFUSED_ENROLLMENTS_PER_ADDRESS,
    );
  }

  countUnknownCredential(address: string): Promise<void> {
    return this.count(
      'agent-unknown-credential',
      address,
      UNKNOWN_CREDENTIALS_PER_ADDRESS,
    );
  }

  private async count(
    name: string,
    client: string,
    limit: number,
  ): Promise<void> {
    const ttl = minutes(1);
    const { isBlocked } = await this.storage.increment(
      `${name}:${client}`,
      ttl,
      limit,
      ttl,
      name,
    );
    if (isBlocked) throw new ThrottlerException();
  }
}
