const HOME = '/';
const SELF = 'http://self.invalid';

/** Turns an untrusted `returnTo` into a path on this site, or the home page. */
export function safeReturnPath(value: string | null | undefined): string {
  if (!value?.startsWith('/') || !URL.canParse(value, SELF)) return HOME;

  // Parsing first shows the path a browser would really open.
  const { origin, pathname, search } = new URL(value, SELF);
  const leavesSite = origin !== SELF || pathname.startsWith('//');
  const isSignIn = pathname === '/login' || pathname.startsWith('/login/');
  return leavesSite || isSignIn ? HOME : `${pathname}${search}`;
}
