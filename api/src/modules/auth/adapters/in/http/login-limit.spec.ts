import type { NestExpressApplication } from '@nestjs/platform-express';
import request, { type Response } from 'supertest';
import type { App } from 'supertest/types.js';
import {
  credentials,
  startAuthApp,
} from '../../../../../../test/auth/start-auth-app.js';
import type { TokenPair } from '../../../application/token-pair.js';
import { CreateAdministrator } from '../../../application/use-cases/create-administrator.js';

const guesser = '203.0.113.1';
const otherClient = '203.0.113.2';
const colleague = {
  email: 'grace@example.test',
  password: 'another long password',
};

describe('the limits of POST /auth/login', () => {
  let app: NestExpressApplication | undefined;
  let server: App;

  afterEach(async () => {
    await app?.close();
    app = undefined;
    vi.unstubAllEnvs();
  });

  async function start(env: Record<string, string> = {}): Promise<void> {
    ({ app, server } = await startAuthApp({ fastPasswords: true, env }));
  }

  async function login(client: string, body?: object): Promise<Response> {
    return request(server)
      .post('/auth/login')
      .set('X-Forwarded-For', client)
      .send(body);
  }

  async function guess(emails: string[]): Promise<number[]> {
    const statuses: number[] = [];
    for (const email of emails) {
      const response = await login(guesser, {
        email,
        password: 'a wrong password',
      });
      statuses.push(response.status);
    }
    return statuses;
  }

  function times(count: number, email = credentials.email): string[] {
    return Array<string>(count).fill(email);
  }

  function differentEmails(count: number): string[] {
    return Array.from({ length: count }, (_, i) => `person${i}@example.test`);
  }

  describe('10 attempts a minute per address and email', () => {
    beforeEach(() => start());

    it('answers 429 to the eleventh attempt, even with the right password', async () => {
      expect(await guess(times(10))).toEqual(Array(10).fill(401));

      const eleventh = await login(guesser, credentials);

      expect(eleventh.status).toBe(429);
    });

    it('lets another administrator sign in from the same address', async () => {
      await app!.get(CreateAdministrator, { strict: false }).execute(colleague);
      await guess(times(10));
      const blocked = await login(guesser, credentials);

      const other = await login(guesser, colleague);

      expect(blocked.status).toBe(429);
      expect(other.status).toBe(200);
    });

    it('leaves other addresses alone', async () => {
      await guess(times(10));
      const blocked = await login(guesser, credentials);

      const other = await login(otherClient, credentials);

      expect(blocked.status).toBe(429);
      expect(other.status).toBe(200);
    });

    it('counts an email in other case or with spaces around it as the same', async () => {
      const variants = [
        'ada@example.test',
        'ADA@EXAMPLE.TEST',
        '  ada@example.test',
        'Ada@Example.Test  ',
        ' aDa@example.test ',
      ];
      expect(await guess([...variants, ...variants])).toEqual(
        Array(10).fill(401),
      );

      const eleventh = await login(guesser, credentials);

      expect(eleventh.status).toBe(429);
    });

    it('still lets the same address refresh a session', async () => {
      const session = await login(otherClient, credentials);
      await guess(times(10));
      const blocked = await login(guesser, credentials);

      const refresh = await request(server)
        .post('/auth/refresh')
        .set('X-Forwarded-For', guesser)
        .send({ refreshToken: (session.body as TokenPair).refreshToken });

      expect(blocked.status).toBe(429);
      expect(refresh.status).toBe(200);
    });

    it.each([
      ['no body', undefined],
      ['no email', { password: 'a wrong password' }],
      ['a number as the email', { email: 42, password: 'a wrong password' }],
      [
        'an object as the email',
        { email: { address: 'ada' }, password: 'a wrong password' },
      ],
    ])('answers 400 to %s', async (_case, body) => {
      const response = await login(guesser, body);

      expect(response.status).toBe(400);
    });
  });

  describe('the general limit per address', () => {
    it('covers attempts with a different email each time', async () => {
      await start({ RATE_LIMIT: '12' });

      const statuses = await guess(differentEmails(13));

      expect(statuses).toEqual([...Array<number>(12).fill(401), 429]);
    });

    it('covers one email when it is lower than 10', async () => {
      await start({ RATE_LIMIT: '3' });

      const statuses = await guess(times(4));

      expect(statuses).toEqual([401, 401, 401, 429]);
    });
  });
});
