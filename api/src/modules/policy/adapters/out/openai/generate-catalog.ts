import { writeFile } from 'node:fs/promises';
import type { ConnectorPackage } from './connector-package.js';
import { loadConnectorPackages } from './connector-packages.js';
import { parseConnectorPackages } from './parse-connector-packages.js';
import { raiseVersions } from './raise-versions.js';
import { selectConnector } from './select-connector.js';

const REPOSITORY = 'openai/plugins';
const OUTPUT = 'src/modules/policy/adapters/out/openai/connector-packages.json';

interface MarketplaceEntry {
  name: string;
  source: { source: string; path?: string };
}

const commit = process.argv[2] ?? (await latestCommit());
if (!/^[0-9a-f]{40}$/.test(commit)) throw new Error('Not a full commit id');

const marketplace = (await download(
  '.agents/plugins/api_marketplace.json',
)) as {
  plugins: MarketplaceEntry[];
};

const selected: ConnectorPackage[] = [];
const leftOut: Record<string, string> = {};
for (const { name, source } of marketplace.plugins) {
  if (!/^[a-z0-9-]+$/.test(name)) throw new Error('Unexpected plugin name');
  if (source.source !== 'local') {
    leftOut[name] = 'is kept in another repository';
    continue;
  }
  if (source.path !== `./plugins/${name}`) {
    throw new Error(`${name}: unexpected folder`);
  }

  const result = selectConnector({
    id: name,
    manifest: await download(`plugins/${name}/.codex-plugin/plugin.json`),
    servers: await download(`plugins/${name}/.mcp.json`),
  });
  if ('connector' in result) selected.push(result.connector);
  else leftOut[name] = result.leftOut;
}

selected.sort((a, b) => (a.id < b.id ? -1 : 1));
const connectors = raiseVersions(
  loadConnectorPackages(),
  parseConnectorPackages(selected),
);
const catalog = {
  source: { repository: REPOSITORY, commit },
  connectors,
  leftOut,
};
await writeFile(OUTPUT, `${JSON.stringify(catalog, null, 2)}\n`);
console.log(`${connectors.length} connectors from ${REPOSITORY}@${commit}`);
console.log('Left out:');
for (const [name, reason] of Object.entries(leftOut)) {
  console.log(`  ${name} ${reason}`);
}

async function latestCommit(): Promise<string> {
  const response = await fetch(
    `https://api.github.com/repos/${REPOSITORY}/commits/HEAD`,
    { headers: { accept: 'application/vnd.github.sha' } },
  );
  if (!response.ok) throw new Error(`Latest commit: ${response.status}`);
  return response.text();
}

/** Undefined when the file does not exist. */
async function download(path: string): Promise<unknown> {
  const response = await fetch(
    `https://raw.githubusercontent.com/${REPOSITORY}/${commit}/${path}`,
  );
  if (response.status === 404) return undefined;
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return response.json();
}
