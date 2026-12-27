import type { Platform } from '../../../domain/platform.js';
import type { ConnectorPackage } from './connector-package.js';
import { tomlString } from './toml-string.js';

const AGENTS: Record<Platform, { folder: string; executable: string }> = {
  windows: {
    folder: 'C:\\Program Files\\ConnectorAgent',
    executable: '\\connector-agent.exe',
  },
  macos: {
    folder: '/Library/Application Support/ConnectorAgent',
    executable: '/connector-agent',
  },
  linux: { folder: '/usr/local/sbin', executable: '/connector-agent' },
};

/** Has the agent check each call, because an open chat keeps the servers it started with. */
export function hookToml(
  packages: ConnectorPackage[],
  platform: Platform,
): string {
  const { folder, executable } = AGENTS[platform];
  const folderKey =
    platform === 'windows' ? 'windows_managed_dir' : 'managed_dir';
  const allowed = packages.flatMap(({ servers }) =>
    servers.map(({ name }) => ` ${toolPrefix(name)}`),
  );
  return `
# Stops a blocked connector in chats that were already open. The agent reads the next line.
# connector-agent allows:${allowed.join('')}
[hooks]
${folderKey} = ${tomlString(folder)}

[[hooks.PreToolUse]]
matcher = "^mcp__"

[[hooks.PreToolUse.hooks]]
type = "command"
command = ${tomlString(`"${folder}${executable}" hook`)}
timeout = 10
`;
}

/** How Codex begins the names of a server's tools. */
function toolPrefix(server: string): string {
  return `mcp__${server.replaceAll(/[^A-Za-z0-9_]/g, '_')}__`;
}
