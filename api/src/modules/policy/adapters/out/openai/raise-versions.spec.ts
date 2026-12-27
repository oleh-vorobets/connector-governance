import {
  canvaPackage,
  figmaPackage,
  slackPackage,
} from '../../../../../../test/policy/openai/sample-packages.js';
import { raiseVersions } from './raise-versions.js';

const url = 'https://mcp.example.test/mcp';
const server = {
  name: 'main',
  url,
  oauth: { client_id: 'made-up-client' },
  oauth_resource: url,
};
const published = { ...slackPackage, version: 3, servers: [server] };
const regenerated = { ...published, version: 1 };

describe('raiseVersions', () => {
  it.each([
    ['nothing changed', {}],
    [
      'only its texts changed',
      { name: 'New', publisher: 'New', category: 'New', summary: 'New' },
    ],
    [
      'only the order of the server properties changed',
      { servers: [Object.fromEntries(Object.entries(server).reverse())] },
    ],
  ])('keeps the version when %s', (_case, change) => {
    const next = { ...regenerated, ...change } as typeof regenerated;

    expect(raiseVersions([published], [next])).toStrictEqual([
      { ...next, version: 3 },
    ]);
  });

  it.each([
    ['url', [{ ...server, url: 'https://new.example.test/mcp' }]],
    ['client_id', [{ ...server, oauth: { client_id: 'another-client' } }]],
    ['missing client_id', [{ name: 'main', url, oauth_resource: url }]],
    ['oauth_resource', [{ ...server, oauth_resource: `${url}/new` }]],
    ['server name', [{ ...server, name: 'renamed' }]],
    ['added server', [server, { name: 'second', url }]],
  ])('raises the version by one for a new %s', (_case, servers) => {
    const next = { ...regenerated, servers };

    expect(raiseVersions([published], [next])).toStrictEqual([
      { ...next, version: 4 },
    ]);
  });

  it('raises the version by one for a removed server', () => {
    const before = { ...published, servers: [server, { name: 'second', url }] };

    expect(raiseVersions([before], [regenerated])).toStrictEqual([
      { ...regenerated, version: 4 },
    ]);
  });

  it('follows the next list: its order, its additions at version 1, its removals', () => {
    const previous = [published, { ...figmaPackage, version: 2 }];
    const next = [{ ...canvaPackage, version: 5 }, regenerated];

    expect(raiseVersions(previous, next)).toStrictEqual([
      { ...canvaPackage, version: 1 },
      { ...regenerated, version: 3 },
    ]);
  });

  it('leaves both lists as they were', () => {
    const previous = [published];
    const next = [{ ...regenerated, servers: [{ name: 'main', url }] }];
    const before = structuredClone({ previous, next });

    raiseVersions(previous, next);

    expect({ previous, next }).toStrictEqual(before);
  });
});
