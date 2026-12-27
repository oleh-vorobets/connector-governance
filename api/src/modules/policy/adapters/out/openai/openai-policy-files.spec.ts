import {
  canvaPackage,
  figmaPackage,
  slackPackage,
  twoServerPackage,
} from '../../../../../../test/policy/openai/sample-packages.js';
import { readVerifiedFiles } from '../../../../../../test/policy/openai/verified-files.js';
import {
  canva,
  figma,
  linear,
  slack,
} from '../../../../../../test/policy/sample-connectors.js';
import type { PolicyFile } from '../../../application/ports/policy-files.js';
import { OpenAiPolicyFiles } from './openai-policy-files.js';

const verifiedLines = {
  marketplace: '"/etc/codex/marketplace"',
  managedDir: 'managed_dir = "/usr/local/sbin"',
  command: String.raw`command = "\"/usr/local/sbin/connector-agent\" hook"`,
};
const macosLines = {
  marketplace: '"/etc/codex/marketplace"',
  managedDir: 'managed_dir = "/Library/Application Support/ConnectorAgent"',
  command: String.raw`command = "\"/Library/Application Support/ConnectorAgent/connector-agent\" hook"`,
};
const windowsLines = {
  marketplace: String.raw`"C:\\ProgramData\\OpenAI\\Codex\\marketplace"`,
  managedDir: String.raw`windows_managed_dir = "C:\\Program Files\\ConnectorAgent"`,
  command: String.raw`command = "\"C:\\Program Files\\ConnectorAgent\\connector-agent.exe\" hook"`,
};

function contentsByPath(files: PolicyFile[]): Record<string, string> {
  return Object.fromEntries(files.map((file) => [file.path, file.contents]));
}

describe('OpenAiPolicyFiles', () => {
  const policyFiles = new OpenAiPolicyFiles([
    canvaPackage,
    twoServerPackage,
    figmaPackage,
    slackPackage,
  ]);
  const approved = [slack, figma, canva].map((connector) => ({
    ...connector,
    name: 'Not the name in the package',
  }));

  describe.each([
    ['approved', approved],
    ['blocked', []],
  ] as const)('with the verified %s policy', (policy, connectors) => {
    it.each([
      ['linux', verifiedLines],
      ['macos', macosLines],
      ['windows', windowsLines],
    ] as const)('renders exactly its files on %s', (platform, lines) => {
      const expected = Object.fromEntries(
        Object.entries(readVerifiedFiles(policy)).map(([path, contents]) => [
          path,
          contents
            .replaceAll(verifiedLines.marketplace, () => lines.marketplace)
            .replace(verifiedLines.managedDir, () => lines.managedDir)
            .replace(verifiedLines.command, () => lines.command),
        ]),
      );

      const files = policyFiles.render([...connectors], platform);

      expect(contentsByPath(files)).toEqual(expected);
      expect(files).toHaveLength(Object.keys(expected).length);
    });
  });

  it('lists the rules first and the marketplace last', () => {
    const paths = policyFiles.render(approved, 'linux').map(({ path }) => path);

    expect(paths.slice(0, 2)).toEqual(['requirements.toml', 'config.toml']);
    expect(paths.slice(2, -1).map((path) => path.split('/')[2])).toEqual([
      'slack',
      'slack',
      'figma',
      'figma',
      'canva',
      'canva',
    ]);
    expect(paths.at(-1)).toBe('marketplace/.agents/plugins/marketplace.json');
  });

  it('writes the version of a package as a major version', () => {
    const files = contentsByPath(
      policyFiles.render([{ ...slack, id: 'two-servers' }], 'linux'),
    );

    expect(
      JSON.parse(
        files['marketplace/plugins/two-servers/.codex-plugin/plugin.json'] ??
          '',
      ),
    ).toMatchObject({ version: '3.0.0' });
  });

  it('pins every server of a package', () => {
    const files = contentsByPath(
      policyFiles.render([{ ...slack, id: 'two-servers' }], 'linux'),
    );

    expect(files['requirements.toml']).toContain(`
[plugins."two-servers@approved".mcp_servers.docs]
identity = { url = "https://docs.example.test/mcp" }

[plugins."two-servers@approved".mcp_servers.team_chat]
identity = { url = "https://chat.example.test/mcp" }
`);
    expect(
      JSON.parse(files['marketplace/plugins/two-servers/.mcp.json'] ?? ''),
    ).toEqual({
      mcpServers: {
        docs: { type: 'http', url: 'https://docs.example.test/mcp' },
        team_chat: { type: 'http', url: 'https://chat.example.test/mcp' },
      },
    });
  });

  it('keeps a name with a double quote and a backslash valid JSON', () => {
    const name = String.raw`The "Slack" \ Team`;
    const files = contentsByPath(
      new OpenAiPolicyFiles([{ ...slackPackage, name }]).render(
        [slack],
        'linux',
      ),
    );

    expect(
      JSON.parse(
        files['marketplace/plugins/slack/.codex-plugin/plugin.json'] ?? '',
      ),
    ).toMatchObject({ interface: { displayName: name } });
  });

  it('refuses an approved connector without a package', () => {
    expect(() => policyFiles.render([slack, linear], 'linux')).toThrow();
  });
});
