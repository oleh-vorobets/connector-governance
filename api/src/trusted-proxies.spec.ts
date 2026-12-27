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

describe('configureApp behind a remote proxy', () => {
  let app: NestExpressApplication | undefined;

  async function createApp(env: {
    TRUSTED_PROXIES?: string;
    RATE_LIMIT?: string;
  }): Promise<NestExpressApplication> {
    vi.stubEnv('DATABASE_URL', 'postgresql://app:app@localhost:1/app');
    vi.stubEnv('JWT_SECRET', 'fake-jwt-secret-for-tests-only-0123456789');
    vi.stubEnv('ENROLLMENT_KEY', 'fake-enrollment-key-for-tests-only-0123');
    vi.stubEnv('CORS_ORIGINS', '');
    vi.stubEnv('TRUSTED_PROXIES', env.TRUSTED_PROXIES ?? '');
    vi.stubEnv('RATE_LIMIT', env.RATE_LIMIT ?? '');

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [ProbeController],
    }).compile();

    app = moduleRef.createNestApplication<NestExpressApplication>();
    return app;
  }

  async function startApp(env: Parameters<typeof createApp>[0]): Promise<App> {
    const created = await createApp(env);
    configureApp(created);
    await created.init();
    return created.getHttpServer();
  }

  async function probeStatuses(
    server: App,
    forwardedFor: string[],
  ): Promise<number[]> {
    const statuses: number[] = [];
    for (const addresses of forwardedFor) {
      const response = await request(server)
        .get('/probe')
        .set('X-Forwarded-For', addresses);
      statuses.push(response.status);
    }
    return statuses;
  }

  afterEach(async () => {
    await app?.close();
    app = undefined;
    vi.unstubAllEnvs();
  });

  it.each([
    ['a single address', '10.0.0.5', '10.0.0.5'],
    [
      'a list with spaces, an empty entry and a subnet',
      ' 192.0.2.7 , , 10.0.0.0/8 ',
      '10.1.2.3',
    ],
    ['a subnet in netmask form', '10.0.0.0/255.0.0.0', '10.1.2.3'],
    ['a range name', 'uniquelocal', '10.1.2.3'],
  ])(
    'limits each client behind a trusted proxy separately: %s',
    async (_form, trustedProxies, proxy) => {
      const server = await startApp({
        TRUSTED_PROXIES: trustedProxies,
        RATE_LIMIT: '2',
      });

      const statuses = await probeStatuses(server, [
        `203.0.113.1, ${proxy}`,
        `203.0.113.1, ${proxy}`,
        `203.0.113.1, ${proxy}`,
        `203.0.113.2, ${proxy}`,
      ]);

      expect(statuses).toEqual([200, 200, 429, 200]);
    },
  );

  it('ignores addresses a client invents in front of its own', async () => {
    const server = await startApp({
      TRUSTED_PROXIES: '10.0.0.5',
      RATE_LIMIT: '2',
    });

    const statuses = await probeStatuses(server, [
      '198.51.100.1, 203.0.113.1, 10.0.0.5',
      '198.51.100.2, 203.0.113.1, 10.0.0.5',
      '198.51.100.3, 203.0.113.1, 10.0.0.5',
      '198.51.100.3, 203.0.113.2, 10.0.0.5',
    ]);

    expect(statuses).toEqual([200, 200, 429, 200]);
  });

  it.each([
    ['nonsense', 'nonsense'],
    ['10.0.0.0/33', '10.0.0.0/33'],
    ['10.0.0.5,nonsense', 'nonsense'],
    ['1', '1'],
  ])(
    'refuses the invalid TRUSTED_PROXIES "%s" and names "%s"',
    async (trustedProxies, offendingValue) => {
      const created = await createApp({ TRUSTED_PROXIES: trustedProxies });

      expect(() => configureApp(created)).toThrow('TRUSTED_PROXIES');
      expect(() => configureApp(created)).toThrow(offendingValue);
    },
  );

  it.each([
    'true',
    '*',
    '0.0.0.0/0',
    '::/0',
    '::ffff:0:0/96',
    '0.0.0.0/1,128.0.0.0/1',
  ])(
    'refuses TRUSTED_PROXIES "%s", which would trust everybody',
    async (trustedProxies) => {
      const created = await createApp({ TRUSTED_PROXIES: trustedProxies });

      expect(() => configureApp(created)).toThrow('TRUSTED_PROXIES');
    },
  );

  it('allows 300 requests a minute when RATE_LIMIT is empty', async () => {
    const server = await startApp({ RATE_LIMIT: '' });

    const response = await request(server).get('/probe');

    expect(response.headers).toHaveProperty('x-ratelimit-limit', '300');
  });
});
