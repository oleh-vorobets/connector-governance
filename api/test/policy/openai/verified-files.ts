import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

/** The exact files that were verified in the lab, by path. */
export function readVerifiedFiles(
  policy: 'approved' | 'blocked',
): Record<string, string> {
  const folder = join(import.meta.dirname, 'verified', policy);
  return Object.fromEntries(
    readdirSync(folder, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => join(entry.parentPath, entry.name))
      .map((file) => [
        relative(folder, file).split(sep).join('/'),
        readFileSync(file, 'utf8'),
      ]),
  );
}
