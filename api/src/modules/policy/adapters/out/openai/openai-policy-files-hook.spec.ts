import {
  canvaPackage,
  slackPackage,
  twoServerPackage,
} from '../../../../../../test/policy/openai/sample-packages.js';
import {
  canva,
  slack,
} from '../../../../../../test/policy/sample-connectors.js';
import type { Connector } from '../../../domain/connector.js';
import type { ConnectorPackage } from './connector-package.js';
import { loadConnectorPackages } from './connector-packages.js';
import { OpenAiPolicyFiles } from './openai-policy-files.js';

/** Every line the agent's hook could take for its list of allowed prefixes. */
function allowLines(
  packages: ConnectorPackage[],
  approved: Connector[],
): string[] {
  const files = new OpenAiPolicyFiles(packages).render(approved, 'linux');
  const rules = files.find(({ path }) => path === 'requirements.toml');
  return (rules?.contents ?? '')
    .split('\n')
    .filter((line) => line.startsWith('# connector-agent allows:'));
}

describe('the allow line the hook reads', () => {
  it('lists a prefix for each server, in the order of the policy', () => {
    const packages = [canvaPackage, twoServerPackage, slackPackage];
    const twoServers = { ...slack, id: 'two-servers' };

    expect(allowLines(packages, [slack, twoServers, canva])).toEqual([
      '# connector-agent allows: mcp__slack__ mcp__docs__ mcp__team_chat__ mcp__canva__',
    ]);
  });

  it('writes every hyphen of a server name as an underscore', () => {
    const packages = [
      {
        ...slackPackage,
        servers: [
          { name: 'two-hyphens-Here_1', url: 'https://two.example.test/mcp' },
          { name: 'atlassian-rovo', url: 'https://rovo.example.test/mcp' },
        ],
      },
    ];

    expect(allowLines(packages, [slack])).toEqual([
      '# connector-agent allows: mcp__two_hyphens_Here_1__ mcp__atlassian_rovo__',
    ]);
  });

  it('ends after the colon when nothing is approved', () => {
    expect(allowLines([slackPackage], [])).toEqual([
      '# connector-agent allows:',
    ]);
  });

  it.each(loadConnectorPackages().map((found) => [found.id, found] as const))(
    'holds one well-formed prefix for each server of the shipped %s',
    (id, found) => {
      const lines = allowLines([found], [{ ...slack, id }]);

      expect(lines).toEqual([
        expect.stringMatching(
          /^# connector-agent allows:( mcp__[A-Za-z0-9_]+__)+$/,
        ),
      ]);
      expect(lines[0]?.match(/ mcp__/g)).toHaveLength(found.servers.length);
    },
  );
});
