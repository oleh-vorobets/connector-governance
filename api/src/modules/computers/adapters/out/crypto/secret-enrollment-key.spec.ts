import { SecretEnrollmentKey } from './secret-enrollment-key.js';

const key = 'fake-enrollment-key-for-tests-only-0123';

describe('SecretEnrollmentKey', () => {
  const enrollmentKey = new SecretEnrollmentKey(key);

  it('matches the same key', () => {
    expect(enrollmentKey.matches(key)).toBe(true);
  });

  it.each([
    ['nothing', ''],
    ['the start of the key', key.slice(0, -1)],
    ['a longer key', `${key}4`],
    ['another case', key.toUpperCase()],
    ['another key of the same length', key.replace('fake', 'real')],
    ['as many characters in more bytes', key.replace('fake', 'f\u00e4ke')],
  ])('does not match %s', (_case, candidate) => {
    expect(enrollmentKey.matches(candidate)).toBe(false);
  });
});
