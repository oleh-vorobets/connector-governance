import {
  randomBytes,
  scrypt,
  type ScryptOptions,
  timingSafeEqual,
} from 'node:crypto';
import { PasswordHasher } from '../../../application/ports/password-hasher.js';

const COST = { N: 2 ** 15, r: 8, p: 3 };
const SALT_BYTES = 16;
const KEY_BYTES = 32;

// Stands in for a missing hash, so that check costs the same. The random key
// belongs to no password.
const NO_HASH = format(randomBytes(SALT_BYTES), randomBytes(KEY_BYTES), COST);

export class ScryptPasswordHasher extends PasswordHasher {
  async hash(password: string): Promise<string> {
    const salt = randomBytes(SALT_BYTES);
    return format(salt, await derive(password, salt, COST), COST);
  }

  async matches(password: string, hash: string | null): Promise<boolean> {
    const [, N, r, p, salt, key] = (hash ?? NO_HASH).split('$');
    if (!salt || !key) throw new Error('A stored password hash is damaged');

    const cost = { N: Number(N), r: Number(r), p: Number(p) };
    const derived = await derive(password, Buffer.from(salt, 'base64'), cost);
    return (
      timingSafeEqual(derived, Buffer.from(key, 'base64')) && hash !== null
    );
  }
}

/** The cost is stored with each hash, so raising it keeps old hashes valid. */
function format(salt: Buffer, key: Buffer, { N, r, p }: typeof COST): string {
  const encoded = [salt, key].map((bytes) => bytes.toString('base64'));
  return ['scrypt', N, r, p, ...encoded].join('$');
}

function derive(
  password: string,
  salt: Buffer,
  cost: typeof COST,
): Promise<Buffer> {
  // Node refuses more than 32 MB by default, just under what this cost needs.
  const options: ScryptOptions = { ...cost, maxmem: 256 * cost.N * cost.r };
  return new Promise((resolve, reject) => {
    scrypt(password, salt, KEY_BYTES, options, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}
