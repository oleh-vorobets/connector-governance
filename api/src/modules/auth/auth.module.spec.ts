import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import {
  credentials,
  startAuthApp,
} from '../../../test/auth/start-auth-app.js';

const secretOf31 = 'k'.repeat(31);
const secretOf32 = 'k'.repeat(32);

describe('JWT_SECRET', () => {
  let app: NestExpressApplication | undefined;

  afterEach(async () => {
    await app?.close();
    app = undefined;
    vi.unstubAllEnvs();
  });

  async function startWith(secret: string | undefined): Promise<App> {
    const started = await startAuthApp({
      env: { JWT_SECRET: secret },
      fastPasswords: true,
    });
    app = started.app;
    return started.server;
  }

  it.each([
    ['missing', undefined],
    ['empty', ''],
  ])('stops the API from starting when it is %s', async (_case, secret) => {
    await expect(startWith(secret)).rejects.toThrow(/JWT_SECRET/);
  });

  it('stops the API from starting with 31 characters, without showing them', async () => {
    const failure = await startWith(secretOf31).then(
      () => 'the API started',
      String,
    );

    expect(failure).toContain('JWT_SECRET');
    expect(failure).not.toContain(secretOf31);
  });

  it('lets administrators sign in with exactly 32 characters', async () => {
    const server = await startWith(secretOf32);

    const response = await request(server)
      .post('/auth/login')
      .send(credentials);

    expect(response.status).toBe(200);
  });
});
