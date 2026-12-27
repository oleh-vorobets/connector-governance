import type { ConnectorPackage } from './connector-package.js';
import { parseConnectorPackages } from './parse-connector-packages.js';

type Properties = Record<string, unknown>;

const SECRET_LIKE =
  /secret|token|password|credential|authorization|api[-_ ]?key/i;

/** Turns a plugin of OpenAI's into a connector we can offer, or says why we cannot. */
export function selectConnector(plugin: {
  id: string;
  manifest: unknown;
  servers: unknown;
}): { connector: ConnectorPackage } | { leftOut: string } {
  if (plugin.servers === undefined) return { leftOut: 'has no server' };
  const { mcpServers } = asProperties(plugin.servers);
  const servers = Object.entries(asProperties(mcpServers)).map(
    ([name, server]): Properties => ({ ...asProperties(server), name }),
  );

  const leftOut = reasonToLeaveOut(servers);
  if (leftOut) return { leftOut };

  const manifest = asProperties(asProperties(plugin.manifest).interface);
  const [connector] = parseConnectorPackages([
    {
      id: plugin.id,
      version: 1,
      name: manifest.displayName,
      publisher: manifest.developerName,
      category: manifest.category,
      summary: manifest.shortDescription,
      servers: servers.map((server) => toServer(plugin.id, server)),
    },
  ]);
  if (!connector) throw new Error(`${plugin.id}: not a connector`);
  return { connector };
}

function reasonToLeaveOut(servers: Properties[]): string | null {
  if (servers.length === 0) return 'has no server';

  const programs = servers.filter((server) => 'command' in server).length;
  if (programs === servers.length) return 'runs a program on the computer';
  if (programs > 0) return 'mixes web servers with programs on the computer';

  return servers.some(carriesSecret) ? 'carries a secret' : null;
}

function carriesSecret(value: unknown): boolean {
  if (typeof value !== 'object' || value === null) return false;
  return Object.entries(value).some(
    ([key, nested]) => SECRET_LIKE.test(key) || carriesSecret(nested),
  );
}

function toServer(id: string, server: Properties): Properties {
  const { type, ...fields } = server;
  if (type !== 'http') throw new Error(`${id}: unknown server type`);
  delete fields.note;
  return fields;
}

function asProperties(value: unknown): Properties {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error('Expected an object');
  }
  return value as Properties;
}
