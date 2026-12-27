import {
  canvaPackage,
  figmaPackage,
  slackPackage,
  twoServerPackage,
} from '../../../../../../test/policy/openai/sample-packages.js';
import { parseConnectorPackages } from './parse-connector-packages.js';

const server = {
  name: 'main',
  url: 'https://mcp.example.test/mcp',
  oauth: { client_id: 'made-up-client' },
  oauth_resource: 'https://mcp.example.test/mcp',
};
const valid = { ...slackPackage, id: 'sample', servers: [server] };

const parsing = (value: unknown) => () => parseConnectorPackages(value);
const parsingPackage = (change: object) => parsing([{ ...valid, ...change }]);
const parsingServer = (change: object) =>
  parsingPackage({ servers: [{ ...server, ...change }] });

function expectRefusalNaming(field: string, parse: () => unknown): void {
  expect(parse).toThrow('sample');
  expect(parse).toThrow(field);
}

describe('parseConnectorPackages', () => {
  const samples = [slackPackage, figmaPackage, canvaPackage, twoServerPackage];
  const longest = {
    id: 'a'.repeat(64),
    version: Number.MAX_SAFE_INTEGER,
    name: 'n'.repeat(200),
    publisher: 'p'.repeat(200),
    category: 'c'.repeat(200),
    summary: 's'.repeat(200),
    servers: [
      {
        ...server,
        name: 'S'.repeat(64),
        oauth: { client_id: 'i'.repeat(200) },
      },
    ],
  };
  const unusual = {
    ...valid,
    id: 'a1-b2-3',
    name: String.raw`Café "R&D" \ 日本`,
    servers: [
      { name: 'My_Server-2', url: 'https://mcp.example.test' },
      { name: 'b', url: 'https://a-b.example.test/v1/mcp_x-y/' },
      { ...server, oauth: { client_id: 'A.b_c-1' } },
    ],
  };

  it.each([
    ['the sample packages', samples],
    ['the longest allowed values', [longest]],
    ['unusual but harmless values', [unusual]],
  ])('returns %s unchanged', (_case, packages) => {
    expect(parseConnectorPackages(structuredClone(packages))).toStrictEqual(
      packages,
    );
  });

  it.each([
    ['null', null],
    ['an object', { packages: [valid] }],
    ['a list with null', [null]],
    ['a list with text', ['slack']],
    ['two packages with one id', [valid, { ...valid, name: 'Other' }]],
  ])('refuses %s', (_case, value) => {
    expect(parsing(value)).toThrow();
  });

  it.each([
    ...['../x', 'a/b', 'a"b', 'A', '', '-a', 'a-', 'a--b', 'a_b'],
    'a'.repeat(65),
    undefined,
  ])('refuses the id %j', (id) => {
    expect(parsingPackage({ id })).toThrow();
  });

  it.each([undefined, 0, -1, 1.5, '1', Number.MAX_SAFE_INTEGER + 1])(
    'refuses the version %j',
    (version) => {
      expect(parsingPackage({ version: 2 })).not.toThrow();
      expectRefusalNaming('version', parsingPackage({ version }));
    },
  );

  describe.each(['name', 'publisher', 'category', 'summary'])('%s', (field) => {
    it.each([
      ['nothing', undefined],
      ['empty text', ''],
      ['201 characters', 'x'.repeat(201)],
      ['a leading space', ' Slack'],
      ['a trailing space', 'Slack '],
      ['a newline', 'Sl\nack'],
      ['a delete character', 'Sl\u007Fack'],
      ['a line separator', 'Sl\u2028ack'],
      ['a paragraph separator', 'Sl\u2029ack'],
      ['a text direction override', 'Sl\u202Eack'],
    ])('refuses %s', (_case, value) => {
      expectRefusalNaming(field, parsingPackage({ [field]: value }));
    });
  });

  it.each([
    ['no servers', []],
    ['servers that are not a list', { main: server }],
    ['a server that is not an object', [null]],
    ['two servers with one name', [server, { ...server }]],
  ])('refuses %s', (_case, servers) => {
    expect(parsingPackage({ servers })).toThrow();
  });

  it.each([
    ...['a.b', 'a]', '__proto__', '', 'a b', '-a', 'a_', 'a--b', 'a-_b'],
    'a'.repeat(65),
  ])('refuses the server name %j', (name) => {
    expect(parsingServer({ name })).toThrow();
  });

  describe.each(['url', 'oauth_resource'])('%s', (field) => {
    it.each([
      42,
      'mcp.example.test/mcp',
      'http://mcp.example.test/mcp',
      'https://user:pass@mcp.example.test/mcp',
      'https://mcp.example.test:8443/mcp',
      'https://mcp.example.test:443/mcp',
      'https://mcp.example.test/mcp?a=b',
      'https://mcp.example.test/mcp?',
      'https://mcp.example.test/mcp#top',
      'https://mcp.example.test/mcp#',
      'https://mcp.example.test/m"cp',
      "https://mcp.example.test/m'cp",
      'https://mcp.example.test/m\\cp',
      'https://mcp.example.test/m cp',
      'https://mcp.example.test/m\ncp',
      ' https://mcp.example.test/mcp',
      'https://mcp.example.test/a/../mcp',
      'https://mcp.example.test/a/%2e%2e/mcp',
      'https://localhost/mcp',
      'https://intranet/mcp',
      'https://127.0.0.1/mcp',
      'https://0x7f.1/mcp',
      'https://[::1]/mcp',
    ])('refuses %j', (value) => {
      expectRefusalNaming(field, parsingServer({ [field]: value }));
    });
  });

  it.each(['a b', 'a"b', 'a/b', 'a\n', 'a'.repeat(201), undefined])(
    'refuses the client_id %j',
    (client_id) => {
      expectRefusalNaming('client_id', parsingServer({ oauth: { client_id } }));
    },
  );

  it.each([
    ['a package', parsingPackage({ hooks: './hooks' })],
    ['a server', parsingServer({ command: 'npx' })],
    [
      'the oauth settings',
      parsingServer({
        oauth: { client_id: 'made-up', client_secret: 'made-up-secret' },
      }),
    ],
  ])('refuses an unknown property in %s', (_case, parse) => {
    expect(parse).toThrow();
  });
});
