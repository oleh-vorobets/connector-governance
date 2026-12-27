import type { CreateAdministrator } from '../../../application/use-cases/create-administrator.js';
import {
  InvalidEmailError,
  PasswordTooShortError,
} from '../../../domain/auth-errors.js';
import { NoPasswordError, readPassword } from './read-password.js';

const EXPECTED_ERRORS = [
  InvalidEmailError,
  PasswordTooShortError,
  NoPasswordError,
];

/** Answers the exit code of the process. */
export async function createAdministratorCommand(
  createAdministrator: CreateAdministrator,
  io: {
    args: string[];
    input: NodeJS.ReadableStream & { isTTY?: boolean };
    output: NodeJS.WritableStream;
  },
): Promise<number> {
  const [email, ...rest] = io.args;
  if (!email || rest.length > 0) {
    io.output.write(
      'Usage: pnpm admin:create <email>\nThe password is read from standard input.\n',
    );
    return 1;
  }

  try {
    const password = await readPassword(io.input, io.output);
    await createAdministrator.execute({ email, password });
  } catch (error) {
    if (!EXPECTED_ERRORS.some((expected) => error instanceof expected)) {
      throw error;
    }
    io.output.write(`${(error as Error).message}\n`);
    return 1;
  }
  io.output.write(
    `${email.trim().toLowerCase()} can sign in with this password. Earlier sessions are over.\n`,
  );
  return 0;
}
