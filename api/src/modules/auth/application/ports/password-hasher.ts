export abstract class PasswordHasher {
  abstract hash(password: string): Promise<string>;

  /** Without a hash, answers false after the same work as a wrong password. */
  abstract matches(password: string, hash: string | null): Promise<boolean>;
}
