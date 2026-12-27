import { selectConnector } from './select-connector.js';

const manifest = {
  name: 'sample',
  version: '0.1.7',
  description: 'Work with Sample using skills.',
  author: { name: 'Someone else', url: 'https://example.test/' },
  skills: './skills/',
  mcpServers: './.mcp.json',
  interface: {
    displayName: 'Sample',
    shortDescription: 'Read and manage Sample',
    longDescription: 'Use Sample to do many things.',
    developerName: 'Sample Inc.',
    category: 'Communication',
    capabilities: ['Interactive', 'Write'],
    brandColor: '#611F69',
  },
};
const web = { type: 'http', url: 'https://mcp.example.test/mcp' };
const oauth = { client_id: 'made-up-client' };
const program = { command: 'npx', args: ['-y', 'sample@latest'], env: {} };

const select = (mcpServers: object) =>
  selectConnector({ id: 'sample', manifest, servers: { mcpServers } });
const selectWithManifest = (changed: unknown) =>
  selectConnector({
    id: 'sample',
    manifest: changed,
    servers: { mcpServers: { sample: web } },
  });

describe('selectConnector', () => {
  it('reduces a plugin to its connection', () => {
    const oauth_resource = 'https://mcp.example.test/mcp';

    expect(
      select({
        'sample-api': { ...web, oauth, oauth_resource },
        docs: { ...web, note: 'Uses OAuth on first connection.' },
      }),
    ).toStrictEqual({
      connector: {
        id: 'sample',
        version: 1,
        name: 'Sample',
        publisher: 'Sample Inc.',
        category: 'Communication',
        summary: 'Read and manage Sample',
        servers: [
          { name: 'sample-api', url: web.url, oauth, oauth_resource },
          { name: 'docs', url: web.url },
        ],
      },
    });
  });

  it('leaves out a plugin without a server file', () => {
    expect(
      selectConnector({ id: 'sample', manifest, servers: undefined }),
    ).toStrictEqual({ leftOut: 'has no server' });
  });

  it.each([
    ['has no server', {}],
    ['runs a program on the computer', { sample: program, other: program }],
    [
      'mixes web servers with programs on the computer',
      { sample: web, other: program },
    ],
  ])('leaves out a plugin that %s', (leftOut, mcpServers) => {
    expect(select(mcpServers)).toStrictEqual({ leftOut });
  });

  it.each([
    [
      'oauth.client_secret',
      {
        oauth: {
          ...oauth,
          client_secret: 'made-up',
          callback_port: 12345,
          callback_url: 'http://127.0.0.1:12345/callback',
        },
      },
    ],
    ['headers.Authorization', { headers: { Authorization: 'made-up' } }],
    ['bearer_token_env_var', { bearer_token_env_var: 'MADE_UP' }],
    ['PASSWORD', { PASSWORD: 'made-up' }],
    ['userCredentials', { userCredentials: 'made-up' }],
    ['headers["X Api Key"]', { headers: { 'X Api Key': 'made-up' } }],
    ['api_key', { api_key: 'made-up' }],
    ['apiKey in a nested list', { options: { all: [{ apiKey: 'made-up' }] } }],
  ])('leaves out a plugin that carries a secret in %s', (_case, extra) => {
    expect(select({ docs: web, sample: { ...web, ...extra } })).toStrictEqual({
      leftOut: 'carries a secret',
    });
  });

  it.each([
    ['an unknown server field', { ...web, headers: { Accept: 'text/plain' } }],
    [
      'an unknown oauth field',
      { ...web, oauth: { ...oauth, scopes: ['read'] } },
    ],
    ['another server type', { ...web, type: 'sse' }],
    ['no server type', { url: web.url }],
    ['an http address', { ...web, url: 'http://mcp.example.test/mcp' }],
    ['a server that is not an object', web.url],
  ])('refuses %s', (_case, server) => {
    expect(() => select({ sample: server })).toThrow();
  });

  it.each([null, [], {}, { mcpServers: null }])(
    'refuses the server file %j',
    (servers) => {
      expect(() =>
        selectConnector({ id: 'sample', manifest, servers }),
      ).toThrow();
    },
  );

  it.each(['displayName', 'developerName', 'category', 'shortDescription'])(
    'refuses a manifest without %s',
    (field) => {
      expect(() =>
        selectWithManifest({
          ...manifest,
          interface: { ...manifest.interface, [field]: undefined },
        }),
      ).toThrow();
    },
  );

  it.each([null, { name: 'sample' }])('refuses the manifest %j', (broken) => {
    expect(() => selectWithManifest(broken)).toThrow();
  });
});
