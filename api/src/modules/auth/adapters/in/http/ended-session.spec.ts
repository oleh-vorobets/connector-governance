import type { NestExpressApplication } from '@nestjs/platform-express';
import request, { type Response } from 'supertest';
import type { App } from 'supertest/types.js';
import type { InMemoryAdministratorSessionRepository } from '../../../../../../test/auth/in-memory-administrator-session-repository.js';
import {
  credentials,
  startAuthApp,
} from '../../../../../../test/auth/start-auth-app.js';
import type { TokenPair } from '../../../application/token-pair.js';
import { CreateAdministrator } from '../../../application/use-cases/create-administrator.js';

describe('Ending a session over HTTP', () => {
  let app: NestExpressApplication | undefined;
  let server: App;
  let sessions: InMemoryAdministratorSessionRepository;

  beforeEach(async () => {
    ({ app, server, sessions } = await startAuthApp({
      fastPasswords: true,
    }));
  });

  afterEach(async () => {
    await app?.close();
    app = undefined;
    vi.unstubAllEnvs();
  });

  async function post(path: string, body: object): Promise<Response> {
    return request(server).post(path).send(body);
  }

  async function signIn(): Promise<TokenPair> {
    const response = await post('/auth/login', credentials);
    expect(response.status).toBe(200);
    return response.body as TokenPair;
  }

  async function refresh(refreshToken: string): Promise<TokenPair> {
    const response = await post('/auth/refresh', { refreshToken });
    expect(response.status).toBe(200);
    return response.body as TokenPair;
  }

  async function statusOfMe(accessToken: string): Promise<number> {
    const response = await request(server)
      .get('/auth/me')
      .set('Authorization', `Bearer ${accessToken}`);
    return response.status;
  }

  it('refuses the access token right after signing out', async () => {
    const { accessToken, refreshToken } = await signIn();
    expect(await statusOfMe(accessToken)).toBe(200);

    await post('/auth/logout', { refreshToken });

    expect(await statusOfMe(accessToken)).toBe(401);
  });

  it('keeps another session of the administrator after signing out', async () => {
    const ended = await signIn();
    const other = await signIn();

    await post('/auth/logout', { refreshToken: ended.refreshToken });

    expect(await statusOfMe(ended.accessToken)).toBe(401);
    expect(await statusOfMe(other.accessToken)).toBe(200);
    await refresh(other.refreshToken);
  });

  it('refuses the access token right after the password is replaced', async () => {
    const { accessToken } = await signIn();
    expect(await statusOfMe(accessToken)).toBe(200);

    await app?.get(CreateAdministrator, { strict: false }).execute({
      ...credentials,
      password: 'another long password',
    });

    expect(await statusOfMe(accessToken)).toBe(401);
  });

  it('ends the session when a token two rotations old is refreshed', async () => {
    const { refreshToken: oldest } = await signIn();
    const { refreshToken: previous } = await refresh(oldest);
    const current = await refresh(previous);

    const reuse = await post('/auth/refresh', { refreshToken: oldest });

    expect(reuse.status).toBe(401);
    const { refreshToken } = current;
    const withCurrent = await post('/auth/refresh', { refreshToken });
    expect(withCurrent.status).toBe(401);
    expect(await statusOfMe(current.accessToken)).toBe(401);
  });

  it.each([
    ['/auth/refresh', 401],
    ['/auth/logout', 204],
  ])(
    'POST %s answers %i to a forged token and keeps the session',
    async (path, status) => {
      const { accessToken, refreshToken } = await signIn();
      const sessionId = sessions.all()[0]?.id;
      expect(refreshToken.split('.')[0]).toBe(sessionId);

      const response = await post(path, {
        refreshToken: `${sessionId}.${'A'.repeat(43)}`,
      });

      expect(response.status).toBe(status);
      expect(await statusOfMe(accessToken)).toBe(200);
      await refresh(refreshToken);
    },
  );
});
