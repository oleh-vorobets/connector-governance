import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';

export class NoPasswordError extends Error {
  constructor() {
    super('No password was given');
    this.name = 'NoPasswordError';
  }
}

/** Reads one line: hidden after a prompt in a terminal, silently from a pipe. */
export function readPassword(
  input: NodeJS.ReadableStream & { isTTY?: boolean },
  output: NodeJS.WritableStream,
): Promise<string> {
  const terminal = input.isTTY === true;
  // readline echoes what is typed to its output, so that goes nowhere.
  const nowhere = new Writable({ write: (_chunk, _encoding, done) => done() });
  const lines = createInterface({ input, output: nowhere, terminal });
  if (terminal) output.write('Password (not shown): ');

  return new Promise((resolve, reject) => {
    lines.once('line', (line) => {
      resolve(line);
      lines.close();
    });
    lines.once('close', () => {
      if (terminal) output.write('\n');
      reject(new NoPasswordError());
    });
  });
}
