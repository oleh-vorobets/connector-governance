import type { ConnectorPackage } from '../../../src/modules/policy/adapters/out/openai/connector-package.js';

export const slackPackage: ConnectorPackage = {
  id: 'slack',
  version: 1,
  name: 'Slack',
  publisher: 'Slack',
  category: 'Communication',
  summary: 'Read and manage Slack',
  servers: [
    {
      name: 'slack',
      url: 'https://mcp.slack.com/mcp',
      oauth: { client_id: '11843774967.11905492103734' },
    },
  ],
};

export const figmaPackage: ConnectorPackage = {
  id: 'figma',
  version: 1,
  name: 'Figma',
  publisher: 'Figma',
  category: 'Creativity',
  summary: 'Figma design-to-code workflows',
  servers: [
    {
      name: 'figma',
      url: 'https://mcp.figma.com/mcp',
      oauth_resource: 'https://mcp.figma.com/mcp',
    },
  ],
};

export const canvaPackage: ConnectorPackage = {
  id: 'canva',
  version: 1,
  name: 'Canva',
  publisher: 'Canva',
  category: 'Creativity',
  summary: 'Create and edit designs',
  servers: [{ name: 'canva', url: 'https://mcp.canva.com/mcp' }],
};

export const twoServerPackage: ConnectorPackage = {
  id: 'two-servers',
  version: 3,
  name: 'Two Servers',
  publisher: 'Example',
  category: 'Productivity',
  summary: 'Read documents and chat',
  servers: [
    { name: 'docs', url: 'https://docs.example.test/mcp' },
    { name: 'team_chat', url: 'https://chat.example.test/mcp' },
  ],
};
