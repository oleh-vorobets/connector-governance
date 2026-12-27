import { Controller, Get } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from './app.module.js';
import { configureApp } from './configure-app.js';
import { Public } from './modules/auth/index.js';

@Public()
@Controller('probe')
class ProbeController {
  @Get()
  probe(): { ok: true } {
    return { ok: true };
  }
}

describe('configureApp', () => {
  let app: NestExpressApplication | undefined;

  async function startApp(env: {
    CORS_ORIGINS?: string;
    RATE_LIMIT?: string;
  }): Promise<App> {
    vi.stubEnv('DATABASE_URL', 'postgresql://app:app@localhost:1/app');
    vi.stubEnv('JWT_SECRET', 'fake-jwt-secret-for-tests-only-0123456789');
    vi.stubEnv('ENROLLMENT_KEY', 'fake-enrollment-key-for-tests-only-0123');
    vi.stubEnv('CORS_ORIGINS', env.CORS_ORIGINS ?? '');
    vi.stubEnv('RATE_LIMIT', env.RATE_LIMIT ?? '100');

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [ProbeController],
    }).compile();

    app = moduleRef.createNestApplication<NestExpressApplication>();
    configureApp(app);
    await app.init();
    return app.getHttpServer();
  }

  afterEach(async () => {
    await app?.close();
    app = undefined;
    vi.unstubAllEnvs();
  });

  it('sends security headers and hides the framework', async () => {
    const server = await startApp({});

    const response = await request(server).get('/probe');

    expect(response.status).toBe(200);
    expect(response.headers).toHaveProperty(
      'x-content-type-options',
      'nosniff',
    );
    expect(response.headers).not.toHaveProperty('x-powered-by');
  });

  it('allows only the origins listed in CORS_ORIGINS', async () => {
    const server = await startApp({
      CORS_ORIGINS: 'https://a.test, https://b.test',
    });

    const listed = await request(server)
      .get('/probe')
      .set('Origin', 'https://b.test');
    const unlisted = await request(server)
      .get('/probe')
      .set('Origin', 'https://evil.test');

    expect(listed.headers).toHaveProperty(
      'access-control-allow-origin',
      'https://b.test',
    );
    expect(unlisted.headers).not.toHaveProperty('access-control-allow-origin');
  });

  it('allows no origin when CORS_ORIGINS is empty', async () => {
    const server = await startApp({ CORS_ORIGINS: '' });

    const response = await request(server)
      .get('/probe')
      .set('Origin', 'https://a.test');

    expect(response.status).toBe(200);
    expect(response.headers).not.toHaveProperty('access-control-allow-origin');
  });

  it('answers 429 once a client exceeds RATE_LIMIT', async () => {
    const server = await startApp({ RATE_LIMIT: '2' });

    const statuses = [
      (await request(server).get('/probe')).status,
      (await request(server).get('/probe')).status,
      (await request(server).get('/probe')).status,
    ];

    expect(statuses).toEqual([200, 200, 429]);
  });

  it('limits each client behind a local proxy separately', async () => {
    const server = await startApp({ RATE_LIMIT: '2' });
    const probeFrom = async (client: string): Promise<number> => {
      const response = await request(server)
        .get('/probe')
        .set('X-Forwarded-For', client);
      return response.status;
    };

    const firstClient = [
      await probeFrom('203.0.113.1'),
      await probeFrom('203.0.113.1'),
      await probeFrom('203.0.113.1'),
    ];
    const secondClient = await probeFrom('203.0.113.2');

    expect(firstClient).toEqual([200, 200, 429]);
    expect(secondClient).toBe(200);
  });

  it('never limits GET /health', async () => {
    const server = await startApp({ RATE_LIMIT: '2' });
    const statusesOf = async (path: string): Promise<number[]> => {
      const statuses: number[] = [];
      for (let i = 0; i < 4; i += 1) {
        statuses.push((await request(server).get(path)).status);
      }
      return statuses;
    };

    // The limited route shows that the limit is active in this app.
    expect(await statusesOf('/probe')).toEqual([200, 200, 429, 429]);
    expect(await statusesOf('/health')).toEqual([200, 200, 200, 200]);
  });
});
