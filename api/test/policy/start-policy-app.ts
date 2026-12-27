import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import type { App } from 'supertest/types.js';
import { AppModule } from '../../src/app.module.js';
import { configureApp } from '../../src/configure-app.js';
import { AdministratorRepository } from '../../src/modules/auth/application/ports/administrator-repository.js';
import { AdministratorSessionRepository } from '../../src/modules/auth/application/ports/administrator-session-repository.js';
import { Clock } from '../../src/modules/policy/application/ports/clock.js';
import { ConnectorCatalog } from '../../src/modules/policy/application/ports/connector-catalog.js';
import { PolicyRepository } from '../../src/modules/policy/application/ports/policy-repository.js';
import { issueAccessToken } from '../auth/active-session.js';
import { newAdministrator } from '../auth/auth-records.js';
import { InMemoryAdministratorRepository } from '../auth/in-memory-administrator-repository.js';
import { InMemoryAdministratorSessionRepository } from '../auth/in-memory-administrator-session-repository.js';
import { jwtSecret } from '../auth/start-auth-app.js';
import { createPolicyPorts, type PolicyPorts } from './policy-ports.js';

export interface PolicyApp extends Pick<
  PolicyPorts,
  'policies' | 'catalog' | 'clock'
> {
  app: NestExpressApplication;
  server: App;
  administrators: InMemoryAdministratorRepository;
  /** Belongs to the one administrator, ada@example.test. */
  accessToken: string;
}

/** Starts the whole API with the sample catalog and nothing published. */
export async function startPolicyApp(): Promise<PolicyApp> {
  const variables = {
    DATABASE_URL: 'postgresql://app:app@localhost:1/app',
    JWT_SECRET: jwtSecret,
    ENROLLMENT_KEY: 'fake-enrollment-key-for-tests-only-0123456789',
    CORS_ORIGINS: '',
    RATE_LIMIT: '100',
  };
  for (const [name, value] of Object.entries(variables)) {
    vi.stubEnv(name, value);
  }

  const { policies, catalog, clock } = createPolicyPorts();
  const sessions = new InMemoryAdministratorSessionRepository();
  const administrators = new InMemoryAdministratorRepository(sessions);
  const administrator = newAdministrator({ email: 'ada@example.test' });
  await administrators.save(administrator);

  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    // Reads only the variables above, never a developer's .env file.
    .overrideProvider(ConfigService)
    .useValue(new ConfigService())
    .overrideProvider(AdministratorRepository)
    .useValue(administrators)
    .overrideProvider(AdministratorSessionRepository)
    .useValue(sessions)
    .overrideProvider(PolicyRepository)
    .useValue(policies)
    .overrideProvider(ConnectorCatalog)
    .useValue(catalog)
    .overrideProvider(Clock)
    .useValue(clock)
    .compile();

  const app = moduleRef.createNestApplication<NestExpressApplication>({
    logger: false,
  });
  configureApp(app);
  // Listening once lets a test send requests at the same moment.
  await app.listen(0, '127.0.0.1');
  return {
    app,
    server: app.getHttpServer(),
    administrators,
    accessToken: await issueAccessToken(sessions, administrator.id, jwtSecret),
    policies,
    catalog,
    clock,
  };
}
