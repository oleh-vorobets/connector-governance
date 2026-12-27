import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PolicyModule } from '../policy/policy.module.js';
import { AgentRateLimits } from './adapters/in/http/agent-rate-limits.js';
import { AgentController } from './adapters/in/http/agent.controller.js';
import { ComputersController } from './adapters/in/http/computers.controller.js';
import { RandomComputerCredentials } from './adapters/out/crypto/random-computer-credentials.js';
import { SecretEnrollmentKey } from './adapters/out/crypto/secret-enrollment-key.js';
import { PrismaComputerRepository } from './adapters/out/persistence/prisma-computer-repository.js';
import { PolicyModuleCurrentPolicy } from './adapters/out/policy/policy-module-current-policy.js';
import { Clock } from './application/ports/clock.js';
import { ComputerCredentials } from './application/ports/computer-credentials.js';
import { ComputerRepository } from './application/ports/computer-repository.js';
import { CurrentPolicy } from './application/ports/current-policy.js';
import { EnrollmentKey } from './application/ports/enrollment-key.js';
import { AuthenticateComputer } from './application/use-cases/authenticate-computer.js';
import { CheckIn } from './application/use-cases/check-in.js';
import { EnrollComputer } from './application/use-cases/enroll-computer.js';
import { ListComputers } from './application/use-cases/list-computers.js';
import { RemoveComputer } from './application/use-cases/remove-computer.js';

const MIN_KEY_LENGTH = 32;

function readEnrollmentKey(config: ConfigService): string {
  const key = config.get<string>('ENROLLMENT_KEY') ?? '';
  if (key.length < MIN_KEY_LENGTH) {
    throw new Error(
      `ENROLLMENT_KEY must be set to at least ${MIN_KEY_LENGTH} characters`,
    );
  }
  return key;
}

@Module({
  imports: [PolicyModule],
  controllers: [AgentController, ComputersController],
  providers: [
    AgentRateLimits,
    { provide: ComputerRepository, useClass: PrismaComputerRepository },
    { provide: ComputerCredentials, useClass: RandomComputerCredentials },
    { provide: CurrentPolicy, useClass: PolicyModuleCurrentPolicy },
    { provide: Clock, useValue: { now: () => new Date() } satisfies Clock },
    {
      provide: EnrollmentKey,
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        new SecretEnrollmentKey(readEnrollmentKey(config)),
    },
    {
      provide: EnrollComputer,
      inject: [ComputerRepository, EnrollmentKey, ComputerCredentials, Clock],
      useFactory: (...ports: ConstructorParameters<typeof EnrollComputer>) =>
        new EnrollComputer(...ports),
    },
    {
      provide: AuthenticateComputer,
      inject: [ComputerRepository, ComputerCredentials],
      useFactory: (
        ...ports: ConstructorParameters<typeof AuthenticateComputer>
      ) => new AuthenticateComputer(...ports),
    },
    {
      provide: CheckIn,
      inject: [ComputerRepository, CurrentPolicy, Clock],
      useFactory: (...ports: ConstructorParameters<typeof CheckIn>) =>
        new CheckIn(...ports),
    },
    {
      provide: ListComputers,
      inject: [ComputerRepository, CurrentPolicy, Clock],
      useFactory: (...ports: ConstructorParameters<typeof ListComputers>) =>
        new ListComputers(...ports),
    },
    {
      provide: RemoveComputer,
      inject: [ComputerRepository],
      useFactory: (computers: ComputerRepository) =>
        new RemoveComputer(computers),
    },
  ],
})
export class ComputersModule {}
