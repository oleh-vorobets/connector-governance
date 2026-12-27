import type { PassThrough } from 'node:stream';
import { setImmediate } from 'node:timers/promises';
import {
  type AuthPorts,
  createAuthPorts,
} from '../../../../../../test/auth/auth-ports.js';
import {
  openTerminal,
  pipe,
  recordOutput,
} from '../../../../../../test/auth/command-line.js';
import { CreateAdministrator } from '../../../application/use-cases/create-administrator.js';
import { createAdministratorCommand } from './create-administrator.command.js';
import { readPassword } from './read-password.js';

const email = 'ada@example.test';
const password = 'correct horse battery';
const STACK_TRACE = /^\s+at /m;

describe('createAdministratorCommand', () => {
  let ports: AuthPorts;
  let output: ReturnType<typeof recordOutput>;

  beforeEach(() => {
    ports = createAuthPorts();
    output = recordOutput();
  });

  async function run(args: string[], input: PassThrough): Promise<number> {
    const exitCode = await createAdministratorCommand(
      new CreateAdministrator(ports.administrators, ports.passwords),
      { args, input, output: output.stream },
    );
    await setImmediate();
    return exitCode;
  }

  it('creates the administrator and confirms the email', async () => {
    const exitCode = await run([' Ada@Example.TEST '], pipe(`${password}\n`));

    expect(exitCode).toBe(0);
    const [administrator, ...others] = ports.administrators.all();
    expect(others).toEqual([]);
    expect(administrator?.email).toBe(email);
    await expect(
      ports.passwords.matches(password, administrator?.passwordHash ?? null),
    ).resolves.toBe(true);
    expect(output.text().toLowerCase()).toContain(email);
    expect(output.text()).not.toContain(password);
  });

  it.each([
    ['no argument', []],
    ['a password after the email', [email, 'typed-password']],
  ])('shows the usage and reads nothing, given %s', async (_case, args) => {
    const input = pipe(`${password}\n`);

    const exitCode = await run(args, input);

    expect(exitCode).not.toBe(0);
    expect(output.text()).toContain('admin:create <email>');
    for (const arg of args) expect(output.text()).not.toContain(arg);
    expect(String(input.read())).toBe(`${password}\n`);
    expect(ports.administrators.all()).toEqual([]);
  });

  it.each([
    [
      'a short password',
      email,
      'elevenchars',
      'The password needs at least 12 characters',
    ],
    [
      'a malformed email',
      'not-an-email',
      password,
      'This is not an email address',
    ],
  ])('explains %s and exits with 1', async (_case, arg, typed, message) => {
    const exitCode = await run([arg], pipe(`${typed}\n`));

    expect(exitCode).toBe(1);
    expect(output.text()).toContain(message);
    expect(output.text()).not.toContain(typed);
    expect(output.text()).not.toMatch(STACK_TRACE);
    expect(ports.administrators.all()).toEqual([]);
  });

  it.each([
    ['empty input', () => pipe('')],
    ['Ctrl-C', pressCtrlC],
  ])('explains %s and exits with 1', async (_case, openInput) => {
    const message = await readPassword(
      openInput(),
      recordOutput().stream,
    ).catch((error: Error) => error.message);

    const exitCode = await run([email], openInput());

    expect(exitCode).toBe(1);
    expect(output.text()).toContain(message);
    expect(output.text()).not.toMatch(STACK_TRACE);
    expect(ports.administrators.all()).toEqual([]);
  });

  it('does not swallow an unexpected failure', async () => {
    vi.spyOn(ports.administrators, 'save').mockRejectedValue(
      new Error('database down'),
    );

    await expect(run([email], pipe(`${password}\n`))).rejects.toThrow(
      'database down',
    );
  });
});

function pressCtrlC(): PassThrough {
  const terminal = openTerminal();
  void terminal.press('\x03');
  return terminal.input;
}
