import 'server-only';

export const ACCESS_COOKIE = 'access_token';
export const REFRESH_COOKIE = 'refresh_token';

const MINUTE = 60;
const DAY = 24 * 60 * MINUTE;

interface ITokenPair {
  accessToken: string;
  refreshToken: string;
}

const cookie = (name: string, value: string, maxAge: number) => ({
  name,
  value,
  maxAge,
  httpOnly: true,
  secure: true,
  sameSite: 'lax' as const,
  path: '/',
});

export const sessionCookies = ({ accessToken, refreshToken }: ITokenPair) => [
  cookie(ACCESS_COOKIE, accessToken, 15 * MINUTE),
  cookie(REFRESH_COOKIE, refreshToken, 30 * DAY),
];

export const expiredSessionCookies = () => [
  cookie(ACCESS_COOKIE, '', 0),
  cookie(REFRESH_COOKIE, '', 0),
];
