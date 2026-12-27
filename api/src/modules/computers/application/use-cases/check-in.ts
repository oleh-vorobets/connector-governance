import { type CheckInReport, recordCheckIn } from '../../domain/check-in.js';
import { UnknownCredentialError } from '../../domain/computer-errors.js';
import type { Clock } from '../ports/clock.js';
import type {
  AuthenticatedComputer,
  ComputerRepository,
} from '../ports/computer-repository.js';
import type { CurrentPolicy, PolicyPackage } from '../ports/current-policy.js';

const CHECK_IN_SECONDS = 60;

export interface PolicyDelivery extends PolicyPackage {
  version: number;
}

export class CheckIn {
  constructor(
    private readonly computers: ComputerRepository,
    private readonly currentPolicy: CurrentPolicy,
    private readonly clock: Clock,
  ) {}

  async execute(
    authenticated: AuthenticatedComputer,
    report: CheckInReport,
  ): Promise<{ policy: PolicyDelivery | null; checkInSeconds: number }> {
    const computer = await this.computers.update(authenticated, (stored) =>
      recordCheckIn(stored, report, this.clock.now()),
    );
    if (!computer) throw new UnknownCredentialError();

    const { version, packages } = await this.currentPolicy.get();
    const current = packages[computer.platform];
    return {
      policy:
        report.appliedDigest === current.digest
          ? null
          : { version, ...current },
      checkInSeconds: CHECK_IN_SECONDS,
    };
  }
}
