import { createHash } from 'node:crypto';
import { RandomComputerCredentials } from './random-computer-credentials.js';

describe('RandomComputerCredentials', () => {
  const credentials = new RandomComputerCredentials();

  it('issues 32 bytes as base64url with their SHA-256 as lower-case hex', () => {
    const { credential, hash } = credentials.issue();

    expect(credential).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(hash).toBe(createHash('sha256').update(credential).digest('hex'));
  });

  it('issues a different credential each time', () => {
    const issued = Array.from(
      { length: 100 },
      () => credentials.issue().credential,
    );

    expect(new Set(issued).size).toBe(100);
  });

  it('hashes a credential to the hash it was issued with', () => {
    const { credential, hash } = credentials.issue();

    expect(new RandomComputerCredentials().hash(credential)).toBe(hash);
  });
});
