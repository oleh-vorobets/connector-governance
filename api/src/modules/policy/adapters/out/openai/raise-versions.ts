import { isDeepStrictEqual } from 'node:util';
import type { ConnectorPackage } from './connector-package.js';

/** An installed connector takes over changed servers only when its version rises. */
export function raiseVersions(
  previous: ConnectorPackage[],
  next: ConnectorPackage[],
): ConnectorPackage[] {
  const known = new Map(previous.map((found) => [found.id, found]));
  return next.map((connector) => {
    const before = known.get(connector.id);
    if (!before) return { ...connector, version: 1 };

    const changed = !isDeepStrictEqual(before.servers, connector.servers);
    return { ...connector, version: before.version + (changed ? 1 : 0) };
  });
}
