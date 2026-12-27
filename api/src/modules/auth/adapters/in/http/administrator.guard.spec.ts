import { Controller, Get } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request, { type Response } from 'supertest';
import type { App } from 'supertest/types.js';
import {
  credentials,
  jwtSecret,
  startAuthApp,
} from '../../../../../../test/auth/start-auth-app.js';
import {
  issueAccessToken,
  storeActiveSession,
} from '../../../../../../test/auth/active-session.js';
import type { InMemoryAdministratorSessionRepository } from '../../../../../../test/auth/in-memory-administrator-session-repository.js';
import type { TokenPair } from '../../../application/token-pair.js';
import {
  type AuthenticatedAdministrator,
  CurrentAdministrator,
  Public,
} from '../../../index.js';

const administratorId = '3f0c6c1e-5a55-4a0e-9a53-0d6f5f1f7a11';

@Controller('probe')
class ProbeController {
  @Get('closed')
  closed(
    @CurrentAdministrator() administrator: AuthenticatedAdministrator,
  ): AuthenticatedAdministrator {
    return administrator;
  }

  @Public()
  @Get('open')
  open(): { ok: true } {
    return { ok: true };
  }

  @Public()
  @Get('mistake')
  mistake(
    @CurrentAdministrator() administrator: AuthenticatedAdministrator,
  ): AuthenticatedAdministrator {
    return administrator;
  }
}

@Public()
@Controller('public-probe')
class PublicProbeController {
  @Get()
  probe(): { ok: true } {
    return { ok: true };
  }
}

describe('AdministratorGuard', () => {
  let app: NestExpressApplication | undefined;
  let sessions: InMemoryAdministratorSessionRepository;

  afterEach(async () => {
    await app?.close();
    app = undefined;
    vi.unstubAllEnvs();
  });

  async function startApp(env: Record<string, string> = {}): Promise<App> {
    const started = await startAuthApp({
      env,
      controllers: [ProbeController, PublicProbeController],
      fastPasswords: true,
    });
    app = started.app;
    sessions = started.sessions;
    return started.server;
  }

  async function getClosed(
    server: App,
    authorization: string,
  ): Promise<Response> {
    return request(server)
      .get('/probe/closed')
      .set('Authorization', authorization);
  }

  function issueToken(): Promise<string> {
    return issueAccessToken(sessions, administratorId, jwtSecret);
  }

  it('gives a route the id of the administrator behind a valid token', async () => {
    const server = await startApp();

    const response = await getClosed(server, `Bearer ${await issueToken()}`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ id: administratorId });
  });

  it('refuses a request without a token', async () => {
    const server = await startApp();

    const response = await request(server).get('/probe/closed');

    expect(response.status).toBe(401);
  });

  it('refuses a garbage token', async () => {
    const server = await startApp();

    const response = await getClosed(server, 'Bearer garbage');

    expect(response.status).toBe(401);
  });

  it('refuses a valid token under another scheme', async () => {
    const server = await startApp();

    const response = await getClosed(server, `Basic ${await issueToken()}`);

    expect(response.status).toBe(401);
  });

  it('refuses an expired token', async () => {
    const server = await startApp();
    const { sessionId } = storeActiveSession(sessions, administratorId);
    const expired = new JwtService({ secret: jwtSecret }).sign(
      { sub: administratorId, sid: sessionId },
      { expiresIn: -1 },
    );

    const response = await getClosed(server, `Bearer ${expired}`);

    expect(response.status).toBe(401);
  });

  it('refuses a refresh token in place of an access token', async () => {
    const server = await startApp();
    const login = await request(server).post('/auth/login').send(credentials);
    const { accessToken, refreshToken } = login.body as TokenPair;

    const withAccess = await getClosed(server, `Bearer ${accessToken}`);
    const withRefresh = await getClosed(server, `Bearer ${refreshToken}`);

    expect(withAccess.status).toBe(200);
    expect(withRefresh.status).toBe(401);
  });

  it.each(['/probe/open', '/public-probe', '/health'])(
    'opens the public route %s without a token',
    async (path) => {
      const server = await startApp();

      const response = await request(server).get(path);

      expect(response.status).toBe(200);
    },
  );

  it('limits the rate of refused requests too', async () => {
    const server = await startApp({ RATE_LIMIT: '2' });

    const statuses = [
      (await request(server).get('/probe/closed')).status,
      (await request(server).get('/probe/closed')).status,
      (await request(server).get('/probe/closed')).status,
    ];

    expect(statuses).toEqual([401, 401, 429]);
  });

  it('answers 500 when a public route asks for the administrator', async () => {
    const server = await startApp();

    const response = await request(server).get('/probe/mistake');

    expect(response.status).toBe(500);
  });
});
