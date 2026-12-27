import { createHmac } from 'node:crypto';
import { JwtAccessTokens } from './jwt-access-tokens.js';

const secret = 'fake-secret-for-tests-only-0123456789';
const otherSecret = 'another-fake-secret-for-tests-9876543210';
const administratorId = '3f0c6c1e-5a55-4a0e-9a53-0d6f5f1f7a11';
const sessionId = '8b1d2f7c-90ab-4c3d-8e21-6a7f5b4c3d2e';
const subject = { administratorId, sessionId };
const issuedAt = Date.parse('2026-03-01T09:00:00.000Z') / 1000;
const lifetime = { iat: issuedAt, exp: issuedAt + 900 };
const claims = { sub: administratorId, sid: sessionId, ...lifetime };

function encode(value: object): string {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

function decode(part: string | undefined): unknown {
  return JSON.parse(Buffer.from(part ?? '', 'base64url').toString('utf8'));
}

function signByHand(payload: object, alg: 'HS256' | 'HS512' = 'HS256'): string {
  const content = `${encode({ alg, typ: 'JWT' })}.${encode(payload)}`;
  const digest = alg === 'HS256' ? 'sha256' : 'sha512';
  const signature = createHmac(digest, secret).update(content);
  return `${content}.${signature.digest('base64url')}`;
}

describe('JwtAccessTokens', () => {
  const tokens = new JwtAccessTokens(secret);

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime('2026-03-01T09:00:00.000Z');
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('issues an HS256 token with only the two ids and a 15 minute lifetime', async () => {
    const token = await tokens.issue(subject);

    const [header, payload, signature] = token.split('.');
    expect(decode(header)).toHaveProperty('alg', 'HS256');
    expect(decode(payload)).toEqual(claims);
    expect(signature).toBe(
      createHmac('sha256', secret)
        .update(`${header}.${payload}`)
        .digest('base64url'),
    );
  });

  it('answers both ids of a token it issued', async () => {
    const token = await tokens.issue(subject);

    await expect(tokens.verify(token)).resolves.toEqual(subject);
  });

  it('accepts a token until its 15 minutes are over', async () => {
    const token = await tokens.issue(subject);

    vi.setSystemTime('2026-03-01T09:14:59.000Z');
    await expect(tokens.verify(token)).resolves.toEqual(subject);

    vi.setSystemTime('2026-03-01T09:15:00.000Z');
    await expect(tokens.verify(token)).resolves.toBeNull();
  });

  it('refuses a token issued with another secret', async () => {
    const token = await new JwtAccessTokens(otherSecret).issue(subject);

    await expect(tokens.verify(token)).resolves.toBeNull();
  });

  it('refuses a token whose payload was changed', async () => {
    const token = await tokens.issue(subject);
    const [header, , signature] = token.split('.');
    const payload = encode({
      ...claims,
      sub: '00000000-0000-4000-8000-000000000000',
    });

    await expect(
      tokens.verify(`${header}.${payload}.${signature}`),
    ).resolves.toBeNull();
  });

  it('accepts a valid token signed by hand', async () => {
    await expect(tokens.verify(signByHand(claims))).resolves.toEqual(subject);
  });

  it.each([
    ['without a signature', `${encode({ alg: 'none' })}.${encode(claims)}.`],
    ['signed with HS512', signByHand(claims, 'HS512')],
    ['without an administrator', signByHand({ sid: sessionId, ...lifetime })],
    ['without a session', signByHand({ sub: administratorId, ...lifetime })],
    ['that is garbage', 'garbage'],
    ['that is garbage in three parts', 'not.a.token'],
    ['that is empty', ''],
  ])('refuses a token %s', async (_case, token) => {
    await expect(tokens.verify(token)).resolves.toBeNull();
  });
});
