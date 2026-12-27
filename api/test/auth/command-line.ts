import { PassThrough } from 'node:stream';
import { setImmediate } from 'node:timers/promises';

/** Collects everything written to it. */
export function recordOutput() {
  const stream = new PassThrough();
  let text = '';
  stream.setEncoding('utf8').on('data', (chunk: string) => (text += chunk));
  return { stream, text: () => text };
}

/** Standard input fed by a pipe that has already closed. */
export function pipe(text: string): PassThrough {
  const input = new PassThrough();
  input.end(text);
  return input;
}

/** Standard input of a terminal, which receives every key as it is pressed. */
export function openTerminal() {
  const setRawMode = vi.fn<(enabled: boolean) => void>();
  const input = Object.assign(new PassThrough(), { isTTY: true, setRawMode });
  return {
    input,
    setRawMode,
    press: async (keys: string) => {
      for (const key of keys) await sendChunk(input, key);
    },
  };
}

/** Lets the reader handle this chunk before the next one arrives. */
export async function sendChunk(
  input: PassThrough,
  chunk: string | Uint8Array,
): Promise<void> {
  input.write(chunk);
  await setImmediate();
}
