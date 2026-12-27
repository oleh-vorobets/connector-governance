import type { Platform } from '../../../domain/platform.js';
import type { ConnectorPackage } from './connector-package.js';
import { hookToml } from './hook-toml.js';
import { tomlString } from './toml-string.js';

export const MARKETPLACE = 'approved';

const NOTHING_APPROVED = `
# Empty on purpose: disables every MCP server, plugin servers included.
[mcp_servers]

# Also drops the skills and hooks of plugins already in the user's cache.
[features]
plugins = false
hooks = true
`;

const ONLY_APPROVED = `
# Placeholder: matches nothing, so hand-added servers are off. Must not be an empty table.
[mcp_servers.none-approved]
identity = { url = "https://blocked.invalid/" }

[features]
hooks = true
`;

export function requirementsToml(
  packages: ConnectorPackage[],
  marketplaceFolder: string,
  platform: Platform,
): string {
  const base = `\
allowed_login_methods = ["api"]

[marketplaces]
restrict_to_allowed_sources = true

[marketplaces.allowed_sources.${MARKETPLACE}]
source = "local"
path = ${tomlString(marketplaceFolder)}
${hookToml(packages, platform)}`;
  if (packages.length === 0) return base + NOTHING_APPROVED;

  const identities = packages.flatMap(({ id, servers }) =>
    servers.map(
      ({ name, url }) => `
[plugins."${id}@${MARKETPLACE}".mcp_servers.${name}]
identity = { url = ${tomlString(url)} }
`,
    ),
  );
  return [base, ONLY_APPROVED, ...identities].join('');
}

export function configToml(marketplaceFolder: string): string {
  return `\
[marketplaces.${MARKETPLACE}]
source_type = "local"
source = ${tomlString(marketplaceFolder)}
`;
}
