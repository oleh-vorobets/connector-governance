import {
  type PolicyFile,
  PolicyFiles,
} from '../../../application/ports/policy-files.js';
import type { Connector } from '../../../domain/connector.js';
import type { Platform } from '../../../domain/platform.js';
import { configToml, MARKETPLACE, requirementsToml } from './codex-toml.js';
import type { ConnectorPackage } from './connector-package.js';

const MARKETPLACE_FOLDERS: Record<Platform, string> = {
  windows: 'C:\\ProgramData\\OpenAI\\Codex\\marketplace',
  macos: '/etc/codex/marketplace',
  linux: '/etc/codex/marketplace',
};

export class OpenAiPolicyFiles extends PolicyFiles {
  private readonly packages: Map<string, ConnectorPackage>;

  constructor(packages: ConnectorPackage[]) {
    super();
    this.packages = new Map(packages.map((found) => [found.id, found]));
  }

  render(approved: Connector[], platform: Platform): PolicyFile[] {
    const packages = approved.map(({ id }) => this.packageOf(id));
    const folder = MARKETPLACE_FOLDERS[platform];
    // The agent writes in this order. With the new rules in place first, no mix
    // of old and new files offers a connector that is no longer approved.
    return [
      {
        path: 'requirements.toml',
        contents: requirementsToml(packages, folder, platform),
      },
      { path: 'config.toml', contents: configToml(folder) },
      ...packages.flatMap(packageFiles),
      {
        path: 'marketplace/.agents/plugins/marketplace.json',
        contents: json(marketplace(packages)),
      },
    ];
  }

  private packageOf(id: string): ConnectorPackage {
    const found = this.packages.get(id);
    if (!found) throw new Error(`No package for connector ${id}`);
    return found;
  }
}

function marketplace(packages: ConnectorPackage[]): object {
  return {
    name: MARKETPLACE,
    interface: { displayName: 'Approved connectors' },
    plugins: packages.map(({ id, category }) => ({
      name: id,
      source: { source: 'local', path: `./plugins/${id}` },
      policy: { installation: 'AVAILABLE', authentication: 'ON_INSTALL' },
      category,
    })),
  };
}

function packageFiles(connector: ConnectorPackage): PolicyFile[] {
  const { id, version, name, category, servers } = connector;
  const folder = `marketplace/plugins/${id}`;
  return [
    {
      path: `${folder}/.codex-plugin/plugin.json`,
      contents: json({
        name: id,
        version: `${version}.0.0`,
        description: `${name} connector approved by your administrator.`,
        interface: {
          displayName: name,
          shortDescription: `Connect to ${name}`,
          category,
        },
      }),
    },
    {
      path: `${folder}/.mcp.json`,
      contents: json({
        mcpServers: Object.fromEntries(
          servers.map(({ name: server, ...connection }) => [
            server,
            { type: 'http', ...connection },
          ]),
        ),
      }),
    },
  ];
}

function json(value: object): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}
