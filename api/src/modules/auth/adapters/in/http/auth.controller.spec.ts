import { randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request, { type Response } from 'supertest';
import type { App } from 'supertest/types.js';
import {
  credentials,
  jwtSecret,
  startAuthApp,
} from '../../../../../../test/auth/start-auth-app.js';
import { issueAccessToken } from '../../../../../../test/auth/active-session.js';
import type { InMemoryAdministratorSessionRepository } from '../../../../../../test/auth/in-memory-administrator-session-repository.js';
import type { TokenPair } from '../../../application/token-pair.js';

const tokenPair = {
  accessToken: expect.stringMatching(/^[\w-]+\.[\w-]+\.[\w-]+$/) as string,
  refreshToken: expect.stringMatching(/^[0-9a-f-]{36}\.[\w-]{43}$/) as string,
};

describe('AuthController', () => {
  let app: NestExpressApplication | undefined;
  let server: App;
  let sessions: InMemoryAdministratorSessionRepository;

  beforeEach(async () => {
    ({ app, server, sessions } = await startAuthApp());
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

  async function me(accessToken: string): Promise<Response> {
    return request(server)
      .get('/auth/me')
      .set('Authorization', `Bearer ${accessToken}`);
  }

  describe('POST /auth/login', () => {
    it('answers 200 with only an access and a refresh token', async () => {
      const response = await post('/auth/login', credentials);

      expect(response.status).toBe(200);
      expect(response.body).toEqual(tokenPair);
    });

    it('ignores the case of the email and the spaces around it', async () => {
      const response = await post('/auth/login', {
        ...credentials,
        email: '  Ada@Example.TEST ',
      });

      expect(response.status).toBe(200);
      expect(response.body).toEqual(tokenPair);
    });

    it('refuses a wrong password and an unknown email with the same 401', async () => {
      const wrongPassword = await post('/auth/login', {
        ...credentials,
        password: 'wrong horse battery',
      });
      const unknownEmail = await post('/auth/login', {
        ...credentials,
        email: 'nobody@example.test',
      });

      expect(wrongPassword.status).toBe(401);
      expect(unknownEmail.status).toBe(401);
      expect(unknownEmail.body).toEqual(wrongPassword.body);
    });

    it.each([
      ['no email', { password: credentials.password }],
      ['no password', { email: credentials.email }],
      ['an email that is not a string', { ...credentials, email: 42 }],
      ['a password that is not a string', { ...credentials, password: 42 }],
      ['an extra field', { ...credentials, role: 'owner' }],
    ])('answers 400 to %s', async (_case, body) => {
      const response = await post('/auth/login', body);

      expect(response.status).toBe(400);
    });
  });

  describe('POST /auth/refresh', () => {
    it('answers 200 with a new pair', async () => {
      const { refreshToken } = await signIn();

      const response = await post('/auth/refresh', { refreshToken });

      expect(response.status).toBe(200);
      expect(response.body).toEqual(tokenPair);
      expect((response.body as TokenPair).refreshToken).not.toBe(refreshToken);
    });

    it('answers two simultaneous requests with the same refresh token', async () => {
      const { refreshToken } = await signIn();

      const [first, second] = await Promise.all([
        post('/auth/refresh', { refreshToken }),
        post('/auth/refresh', { refreshToken }),
      ]);

      expect([first.status, second.status]).toEqual([200, 200]);
      expect((second.body as TokenPair).refreshToken).toBe(
        (first.body as TokenPair).refreshToken,
      );
    });

    it('answers 401 to an unknown token', async () => {
      const response = await post('/auth/refresh', { refreshToken: 'unknown' });

      expect(response.status).toBe(401);
    });
  });

  describe('POST /auth/logout', () => {
    it('answers 204 without a body and ends the session', async () => {
      const { refreshToken } = await signIn();

      const response = await post('/auth/logout', { refreshToken });
      const refresh = await post('/auth/refresh', { refreshToken });

      expect(response.status).toBe(204);
      expect(response.text).toBe('');
      expect(refresh.status).toBe(401);
    });

    it('answers 204 to an unknown token', async () => {
      const response = await post('/auth/logout', { refreshToken: 'unknown' });

      expect(response.status).toBe(204);
    });
  });

  it.each([
    ['/auth/refresh', 'a missing', {}],
    ['/auth/refresh', 'a non-string', { refreshToken: 42 }],
    ['/auth/logout', 'a missing', {}],
  ])('POST %s answers 400 to %s refresh token', async (path, _case, body) => {
    const response = await post(path, body);

    expect(response.status).toBe(400);
  });

  describe('GET /auth/me', () => {
    it('answers only the email to the access token from login', async () => {
      const { accessToken } = await signIn();

      const response = await me(accessToken);

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ email: credentials.email });
    });

    it('accepts the access token from refresh', async () => {
      const { refreshToken } = await signIn();
      const refreshed = await post('/auth/refresh', { refreshToken });

      const response = await me((refreshed.body as TokenPair).accessToken);

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ email: credentials.email });
    });

    it('answers 401 without a token', async () => {
      const response = await request(server).get('/auth/me');

      expect(response.status).toBe(401);
    });

    it('answers 401 when the administrator no longer exists', async () => {
      const accessToken = await issueAccessToken(
        sessions,
        randomUUID(),
        jwtSecret,
      );

      const response = await me(accessToken);

      expect(response.status).toBe(401);
    });
  });
});
