import {
  slackPackage,
  twoServerPackage,
} from '../../../../../../test/policy/openai/sample-packages.js';
import { OpenAiConnectorCatalog } from './openai-connector-catalog.js';

describe('OpenAiConnectorCatalog', () => {
  it('offers each package as a connector at the address of its first server', async () => {
    const catalog = new OpenAiConnectorCatalog([
      slackPackage,
      twoServerPackage,
    ]);

    await expect(catalog.all()).resolves.toStrictEqual([
      {
        id: 'slack',
        name: 'Slack',
        publisher: 'Slack',
        category: 'Communication',
        summary: 'Read and manage Slack',
        address: 'https://mcp.slack.com/mcp',
      },
      {
        id: 'two-servers',
        name: 'Two Servers',
        publisher: 'Example',
        category: 'Productivity',
        summary: 'Read documents and chat',
        address: 'https://docs.example.test/mcp',
      },
    ]);
  });
});
