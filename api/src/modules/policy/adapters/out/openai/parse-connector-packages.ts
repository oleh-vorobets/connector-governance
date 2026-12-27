import type { ConnectorPackage, ConnectorServer } from './connector-package.js';

const ID = /^(?=.{1,64}$)[a-z0-9]+(-[a-z0-9]+)*$/;
const SERVER_NAME = /^(?=.{1,64}$)[a-z0-9]+([-_][a-z0-9]+)*$/i;
const CLIENT_ID = /^[\w.-]{1,200}$/;
const TEXT = /^(?!\s)[^\p{C}\p{Zl}\p{Zp}]{1,200}(?<!\s)$/u;
const HTTPS_URL =
  /^https:\/\/([a-z0-9]+(-+[a-z0-9]+)*\.)+[a-z]{2,63}(\/(?!\.{1,2}(\/|$))[\w.~-]*)*$/;

type Properties = Record<string, unknown>;

/** These values end up in TOML, JSON and paths, so only harmless ones pass. */
export function parseConnectorPackages(value: unknown): ConnectorPackage[] {
  if (!Array.isArray(value)) throw new Error('Connectors are not a list');
  const packages = value.map(parsePackage);
  refuseDuplicates(
    'connector id',
    packages.map(({ id }) => id),
  );
  return packages;
}

function parsePackage(value: unknown): ConnectorPackage {
  const { id, version, name, publisher, category, summary, servers, ...rest } =
    properties(value, 'connector');
  const checkedId = matching(id, ID, 'connector id');
  const label = `connector ${checkedId}`;
  refuseUnknown(rest, label);
  if (!Array.isArray(servers) || servers.length === 0) {
    throw new Error(`${label}: no servers`);
  }

  const parsed = servers.map((server) => parseServer(server, label));
  refuseDuplicates(
    `${label}: server name`,
    parsed.map((server) => server.name),
  );
  return {
    id: checkedId,
    version: parseVersion(version, `${label}: version`),
    name: matching(name, TEXT, `${label}: name`),
    publisher: matching(publisher, TEXT, `${label}: publisher`),
    category: matching(category, TEXT, `${label}: category`),
    summary: matching(summary, TEXT, `${label}: summary`),
    servers: parsed,
  };
}

function parseVersion(value: unknown, label: string): number {
  if (!Number.isSafeInteger(value) || (value as number) < 1) {
    throw new Error(`${label}: refused value`);
  }
  return value as number;
}

function parseServer(value: unknown, label: string): ConnectorServer {
  const { name, url, oauth, oauth_resource, ...rest } = properties(
    value,
    `${label}: server`,
  );
  refuseUnknown(rest, `${label}: server`);
  return {
    name: matching(name, SERVER_NAME, `${label}: server name`),
    url: matching(url, HTTPS_URL, `${label}: url`),
    ...(oauth !== undefined && { oauth: parseOauth(oauth, label) }),
    ...(oauth_resource !== undefined && {
      oauth_resource: matching(
        oauth_resource,
        HTTPS_URL,
        `${label}: oauth_resource`,
      ),
    }),
  };
}

function parseOauth(value: unknown, label: string): { client_id: string } {
  const { client_id, ...rest } = properties(value, `${label}: oauth`);
  refuseUnknown(rest, `${label}: oauth`);
  return { client_id: matching(client_id, CLIENT_ID, `${label}: client_id`) };
}

function properties(value: unknown, label: string): Properties {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error(`${label}: not an object`);
  }
  return value as Properties;
}

function matching(value: unknown, pattern: RegExp, label: string): string {
  if (typeof value !== 'string' || !pattern.test(value)) {
    throw new Error(`${label}: refused value`);
  }
  return value;
}

function refuseUnknown(rest: Properties, label: string): void {
  const [unknown] = Object.keys(rest);
  if (unknown !== undefined) {
    throw new Error(`${label}: unknown property ${JSON.stringify(unknown)}`);
  }
}

function refuseDuplicates(label: string, values: string[]): void {
  const duplicate = values.find(
    (value, index) => values.indexOf(value) !== index,
  );
  if (duplicate) throw new Error(`${label}: duplicate ${duplicate}`);
}
