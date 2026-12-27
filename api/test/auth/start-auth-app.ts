import type { Type } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import type { App } from 'supertest/types.js';
import { AppModule } from '../../src/app.module.js';
import { configureApp } from '../../src/configure-app.js';
import { AdministratorRepository } from '../../src/modules/auth/application/ports/administrator-repository.js';
import { AdministratorSessionRepository } from '../../src/modules/auth/application/ports/administrator-session-repository.js';
import { PasswordHasher } from '../../src/modules/auth/application/ports/password-hasher.js';
import { CreateAdministrator } from '../../src/modules/auth/application/use-cases/create-administrator.js';
import { ScryptPasswordHasher } from '../../src/modules/auth/adapters/out/crypto/scrypt-password-hasher.js';
import { FakePasswordHasher } from './fake-password-hasher.js';
import { InMemoryAdministratorRepository } from './in-memory-administrator-repository.js';
import { InMemoryAdministratorSessionRepository } from './in-memory-administrator-session-repository.js';

export const jwtSecret = 'fake-jwt-secret-for-tests-only-0123456789';
export const credentials = {
  email: 'ada@example.test',
  password: 'correct horse battery',
};

/**
 * Starts the whole API with one administrator, who signs in with `credentials`.
 * `fastPasswords` replaces the deliberately slow password hashing with a fake.
 */
export async function startAuthApp({
  env = {},
  controllers = [],
  fastPasswords = false,
}: {
  env?: Record<string, string | undefined>;
  controllers?: Type[];
  fastPasswords?: boolean;
} = {}): Promise<{
  app: NestExpressApplication;
  server: App;
  sessions: InMemoryAdministratorSessionRepository;
}> {
  const variables = {
    DATABASE_URL: 'postgresql://app:app@localhost:1/app',
    JWT_SECRET: jwtSecret,
    ENROLLMENT_KEY: 'fake-enrollment-key-for-tests-only-0123',
    CORS_ORIGINS: '',
    RATE_LIMIT: '100',
    ...env,
  };
  for (const [name, value] of Object.entries(variables)) {
    vi.stubEnv(name, value);
  }

  const sessions = new InMemoryAdministratorSessionRepository();
  const administrators = new InMemoryAdministratorRepository(sessions);
  const passwords = fastPasswords
    ? new FakePasswordHasher()
    : new ScryptPasswordHasher();
  await new CreateAdministrator(administrators, passwords).execute(credentials);

  const builder = Test.createTestingModule({
    imports: [AppModule],
    controllers,
  })
    // Reads only the variables above, never a developer's .env file.
    .overrideProvider(ConfigService)
    .useValue(new ConfigService())
    .overrideProvider(AdministratorRepository)
    .useValue(administrators)
    .overrideProvider(AdministratorSessionRepository)
    .useValue(sessions);
  if (fastPasswords) {
    builder.overrideProvider(PasswordHasher).useValue(passwords);
  }
  const moduleRef = await builder.compile();

  const app = moduleRef.createNestApplication<NestExpressApplication>({
    logger: false,
  });
  configureApp(app);
  // Listening once lets a test send requests at the same moment.
  await app.listen(0, '127.0.0.1');
  return { app, server: app.getHttpServer(), sessions };
}
