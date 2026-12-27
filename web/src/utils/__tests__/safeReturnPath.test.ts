import { describe, expect, it } from 'vitest';
import { safeReturnPath } from '@/utils/safeReturnPath';

describe('safeReturnPath', () => {
  it.each([
    '/',
    '/history',
    '/computers?status=silent&search=a%20b',
    '/logins',
  ])('returns the same-site path %j with its query', (path) => {
    expect(safeReturnPath(path)).toBe(path);
  });

  it.each([
    ['a missing parameter', undefined],
    ['a null parameter', null],
    ['an empty parameter', ''],
    ['a path without a leading slash', 'computers'],
    ['an https URL', 'https://evil.example/computers'],
    ['a javascript URL', 'javascript:alert(1)'],
    ['a protocol-relative URL', '//evil.example'],
    ['a backslash in place of the second slash', '/\\evil.example'],
    ['a tab between two slashes', '/\t/evil.example'],
    ['a newline between two slashes', '/\n/evil.example'],
    ['a dot segment before a double slash', '/.//evil.example'],
    ['a parent segment before a double slash', '/computers/..//evil.example'],
    ['the sign-in page', '/login'],
    ['the sign-in page with a query', '/login?returnTo=/x'],
  ])('returns "/" for %s', (_case, value) => {
    expect(safeReturnPath(value)).toBe('/');
  });
});
