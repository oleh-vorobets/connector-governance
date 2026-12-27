import { PasswordTooShortError } from './auth-errors.js';

const MIN_PASSWORD_LENGTH = 12;

export function assertPasswordLength(password: string): void {
  if ([...password].length < MIN_PASSWORD_LENGTH) {
    throw new PasswordTooShortError(MIN_PASSWORD_LENGTH);
  }
}
