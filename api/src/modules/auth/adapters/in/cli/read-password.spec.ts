import { PassThrough } from 'node:stream';
import { setImmediate } from 'node:timers/promises';
import {
  openTerminal,
  pipe,
  recordOutput,
  sendChunk,
} from '../../../../../../test/auth/command-line.js';
import { readPassword } from './read-password.js';

describe('readPassword', () => {
  describe('from a pipe', () => {
    it.each([
      ['no line ending', 'correct horse battery'],
      ['\\n', 'correct horse battery\n'],
      ['\\r\\n', 'correct horse battery\r\n'],
      ['more lines', 'correct horse battery\nsecond line\n'],
    ])('resolves with the first line, given %s', async (_case, text) => {
      const output = recordOutput();

      await expect(readPassword(pipe(text), output.stream)).resolves.toBe(
        'correct horse battery',
      );
    });

    it('keeps inner and surrounding spaces', async () => {
      const output = recordOutput();

      await expect(
        readPassword(pipe('  correct  horse \n'), output.stream),
      ).resolves.toBe('  correct  horse ');
    });

    it.each([
      ['words', ['correct ', 'horse', ' battery\n'], 'correct horse battery'],
      ['a line ending', ['correct horse\r', '\n'], 'correct horse'],
      [
        'a multi-byte character',
        // The two bytes of "é" arrive separately.
        ['caf', Uint8Array.of(0xc3), Uint8Array.of(0xa9), ' horse\n'],
        'café horse',
      ],
    ])('joins chunks that split %s', async (_case, chunks, expected) => {
      const input = new PassThrough();
      const password = readPassword(input, recordOutput().stream);

      for (const chunk of chunks) await sendChunk(input, chunk);
      input.end();

      await expect(password).resolves.toBe(expected);
    });

    it('writes no prompt', async () => {
      const output = recordOutput();

      await readPassword(pipe('correct horse battery\n'), output.stream);
      await setImmediate();

      expect(output.text()).toBe('');
    });

    it('rejects when the input ends without any data', async () => {
      await expect(
        readPassword(pipe(''), recordOutput().stream),
      ).rejects.toThrow(/\S/);
    });
  });

  describe('from a terminal', () => {
    it('prompts, then resolves on Enter', async () => {
      const terminal = openTerminal();
      const output = recordOutput();
      const password = readPassword(terminal.input, output.stream);
      await setImmediate();
      expect(output.text()).toContain('Password');

      await terminal.press('correct horse battery\r');

      await expect(password).resolves.toBe('correct horse battery');
    });

    it.each([
      ['a letter', 'horsf\x7fe\r', 'horse'],
      ['an emoji', 'horse\u{1F600}\x7f\r', 'horse'],
      ['nothing', '\x7fhorse\r', 'horse'],
    ])('removes %s on Backspace', async (_case, keys, expected) => {
      const terminal = openTerminal();
      const password = readPassword(terminal.input, recordOutput().stream);

      await terminal.press(keys);

      await expect(password).resolves.toBe(expected);
    });

    it('shows nothing that is typed', async () => {
      const terminal = openTerminal();
      const output = recordOutput();
      const password = readPassword(terminal.input, output.stream);
      await setImmediate();
      const prompt = output.text();

      await terminal.press('correct horsf\x7fe\r');
      await password;
      await setImmediate();

      expect(output.text().replace(/[\r\n]+$/, '')).toBe(prompt);
    });

    it.each([
      ['Enter', 'correct horse battery\r'],
      ['Ctrl-C', 'correct\x03'],
    ])('keeps raw mode on only until %s', async (_case, keys) => {
      const terminal = openTerminal();
      const password = readPassword(terminal.input, recordOutput().stream);
      const settled = Promise.allSettled([password]);
      await setImmediate();
      expect(terminal.setRawMode.mock.calls).toEqual([[true]]);

      await terminal.press(keys);
      await settled;

      expect(terminal.setRawMode.mock.calls).toEqual([[true], [false]]);
    });

    it('rejects on Ctrl-C', async () => {
      const terminal = openTerminal();
      const rejection = expect(
        readPassword(terminal.input, recordOutput().stream),
      ).rejects.toThrow(/\S/);

      await terminal.press('correct\x03');

      await rejection;
    });

    it('rejects when the input ends without any data', async () => {
      const terminal = openTerminal();
      const rejection = expect(
        readPassword(terminal.input, recordOutput().stream),
      ).rejects.toThrow(/\S/);

      terminal.input.end();

      await rejection;
    });
  });
});
