import { NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { signIn } from '@/features/auth/SignInForm/actions';
import type { ISignInState } from '@/features/auth/SignInForm/types';
import { ApiError } from '@/lib/api';
import { createSession } from '@/services/auth';

const browser = vi.hoisted((): { cookies?: unknown } => ({}));

vi.mock('@/services/auth');

vi.mock('next/headers', () => ({
  cookies: () => Promise.resolve(browser.cookies),
}));

vi.mock('next-intl/server', () => ({
  getLocale: () => Promise.resolve('uk'),
}));

const afterAnEarlierFailure: ISignInState = {
  email: 'earlier@acme.test',
  errors: { form: 'unavailable' },
};

const validFields = { email: 'admin@acme.test', password: 'correct horse' };

let response: NextResponse;

function submit(fields: Record<string, string>) {
  const formData = new FormData();
  Object.entries(fields).forEach(([name, value]) => formData.set(name, value));
  return signIn(afterAnEarlierFailure, formData);
}

function sentCookie(name: string) {
  const cookie = response.headers
    .getSetCookie()
    .find((line) => line.startsWith(`${name}=`));
  return cookie?.toLowerCase().split('; ');
}

beforeEach(() => {
  vi.resetAllMocks();
  response = new NextResponse();
  browser.cookies = response.cookies;
  vi.mocked(createSession).mockResolvedValue({
    accessToken: 'access-1',
    refreshToken: 'refresh-1',
  });
});

describe('signIn with missing details', () => {
  it.each([
    { typed: 'nothing', email: '' },
    { typed: 'only spaces', email: '   ' },
  ])(
    'reports the email and the password together when the email is $typed',
    async ({ email }) => {
      const state = await submit({ email, password: '' });

      expect(state.errors).toEqual({
        email: 'emailRequired',
        password: 'passwordRequired',
      });
      expect(createSession).not.toHaveBeenCalled();
      expect(response.headers.getSetCookie()).toEqual([]);
    },
  );

  it('reports only the email when the password is filled in', async () => {
    const state = await submit({ email: '', password: 'correct horse' });

    expect(state).toEqual({ email: '', errors: { email: 'emailRequired' } });
    expect(createSession).not.toHaveBeenCalled();
  });

  it('keeps the typed email when only the password is missing', async () => {
    const state = await submit({ email: 'admin@acme.test', password: '' });

    expect(state).toEqual({
      email: 'admin@acme.test',
      errors: { password: 'passwordRequired' },
    });
    expect(createSession).not.toHaveBeenCalled();
  });
});

describe('signIn sends to the backend', () => {
  it.each([
    {
      name: 'the email without surrounding spaces',
      fields: { email: '  admin@acme.test ', password: 'correct horse' },
      sent: ['admin@acme.test', 'correct horse'],
    },
    {
      name: 'a password of spaces only, as typed',
      fields: { email: 'admin@acme.test', password: '   ' },
      sent: ['admin@acme.test', '   '],
    },
  ])('$name', async ({ fields, sent }) => {
    await expect(submit(fields)).rejects.toHaveProperty('digest');

    expect(vi.mocked(createSession).mock.calls).toEqual([sent]);
  });
});

describe('signIn refused', () => {
  it.each([
    { reason: new ApiError(400), form: 'wrongDetails' },
    { reason: new ApiError(401), form: 'wrongDetails' },
    { reason: new ApiError(429), form: 'tooManyAttempts' },
    { reason: new ApiError(500), form: 'unavailable' },
    { reason: new ApiError(503), form: 'unavailable' },
    { reason: new TypeError('fetch failed'), form: 'unavailable' },
  ])(
    'answers "$form" to "$reason.message", with the email and without the password',
    async ({ reason, form }) => {
      vi.mocked(createSession).mockRejectedValue(reason);

      const state = await submit(validFields);

      expect(state).toEqual({ email: 'admin@acme.test', errors: { form } });
      expect(response.headers.getSetCookie()).toEqual([]);
    },
  );

  it('throws an unexpected error on', async () => {
    const bug = new Error('bug');
    vi.mocked(createSession).mockRejectedValue(bug);

    await expect(submit(validFields)).rejects.toBe(bug);
    expect(response.headers.getSetCookie()).toEqual([]);
  });
});

describe('signIn accepted', () => {
  it.each([
    { name: 'access_token', value: 'access-1', maxAge: 900 },
    { name: 'refresh_token', value: 'refresh-1', maxAge: 2592000 },
  ])(
    'keeps $name in a protected cookie for $maxAge seconds',
    async ({ name, value, maxAge }) => {
      await expect(submit(validFields)).rejects.toHaveProperty('digest');

      expect(sentCookie(name)).toEqual(
        expect.arrayContaining([
          `${name}=${value}`,
          `max-age=${maxAge}`,
          'httponly',
          'secure',
          'samesite=lax',
          'path=/',
        ]),
      );
    },
  );

  it.each([
    {
      returnTo: '/computers?status=silent',
      url: '/uk/computers?status=silent',
    },
    { returnTo: undefined, url: '/uk' },
    { returnTo: '//evil.example', url: '/uk' },
    { returnTo: 'https://evil.example', url: '/uk' },
  ])(
    'redirects to $url when returnTo is $returnTo',
    async ({ returnTo, url }) => {
      const fields = { ...validFields, ...(returnTo && { returnTo }) };

      await expect(submit(fields)).rejects.toHaveProperty(
        'digest',
        expect.stringContaining(`;${url};`),
      );
    },
  );
});
