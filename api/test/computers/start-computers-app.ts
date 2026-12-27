import { randomUUID } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import type { App } from 'supertest/types.js';
import { AppModule } from '../../src/app.module.js';
import { configureApp } from '../../src/configure-app.js';
import { AdministratorSessionRepository } from '../../src/modules/auth/application/ports/administrator-session-repository.js';
import { RandomComputerCredentials } from '../../src/modules/computers/adapters/out/crypto/random-computer-credentials.js';
import { Clock } from '../../src/modules/computers/application/ports/clock.js';
import { ComputerRepository } from '../../src/modules/computers/application/ports/computer-repository.js';
import { CurrentPolicy } from '../../src/modules/computers/application/ports/current-policy.js';
import { issueAccessToken } from '../auth/active-session.js';
import { InMemoryAdministratorSessionRepository } from '../auth/in-memory-administrator-session-repository.js';
import { createComputerPorts } from './computer-ports.js';

const jwtSecret = 'fake-jwt-secret-for-tests-only-0123456789';
const sessions = new InMemoryAdministratorSessionRepository();
export const enrollmentKey = 'fake-enrollment-key-for-tests-only-0123';

export const enrollment = {
  enrollmentKey,
  machineId: '0123456789abcdef'.repeat(4),
  name: 'TRN-MB-0007',
  platform: 'macos',
  agentVersion: '0.2.0',
};

export const report = {
  agentVersion: '0.2.0',
  name: 'TRN-LT-RENAMED',
  appliedVersion: 2,
  appliedDigest: '5f1c'.repeat(16),
  failure: null,
  restoredAt: null,
};

/** Starts the whole API with real credentials and an empty in-memory list. */
export async function startComputersApp(
  env: Record<string, string | undefined> = {},
) {
  const variables = {
    DATABASE_URL: 'postgresql://app:app@localhost:1/app',
    JWT_SECRET: jwtSecret,
    ENROLLMENT_KEY: enrollmentKey,
    CORS_ORIGINS: '',
    RATE_LIMIT: '100',
    ...env,
  };
  for (const [name, value] of Object.entries(variables)) {
    vi.stubEnv(name, value);
  }

  const { computers, currentPolicy, clock } = createComputerPorts();
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    // Reads only the variables above, never a developer's .env file.
    .overrideProvider(ConfigService)
    .useValue(new ConfigService())
    .overrideProvider(AdministratorSessionRepository)
    .useValue(sessions)
    .overrideProvider(ComputerRepository)
    .useValue(computers)
    .overrideProvider(CurrentPolicy)
    .useValue(currentPolicy)
    .overrideProvider(Clock)
    .useValue(clock)
    .compile();

  const app = moduleRef.createNestApplication<NestExpressApplication>({
    logger: false,
  });
  configureApp(app);
  // Listening once lets a test send requests at the same moment.
  await app.listen(0, '127.0.0.1');
  const server: App = app.getHttpServer();
  const credentials = new RandomComputerCredentials();
  return { app, server, computers, currentPolicy, credentials };
}

export type ComputersApp = Awaited<ReturnType<typeof startComputersApp>>;

export async function stopComputersApp(
  started: ComputersApp | undefined,
): Promise<void> {
  await started?.app.close();
  vi.unstubAllEnvs();
}

export function issueAdministratorToken(): Promise<string> {
  return issueAccessToken(sessions, randomUUID(), jwtSecret);
}
