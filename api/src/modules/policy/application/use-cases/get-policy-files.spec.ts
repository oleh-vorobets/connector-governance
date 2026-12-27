import { createHash } from 'node:crypto';
import {
  createPolicyPorts,
  type PolicyPorts,
} from '../../../../../test/policy/policy-ports.js';
import { publish } from '../../../../../test/policy/publish.js';
import { RecordingPolicyFiles } from '../../../../../test/policy/recording-policy-files.js';
import {
  canva,
  figma,
  slack,
} from '../../../../../test/policy/sample-connectors.js';
import type { Connector } from '../../domain/connector.js';
import type { PolicyFile } from '../ports/policy-files.js';
import { GetPolicyFiles } from './get-policy-files.js';

function digestOf(files: PolicyFile[]): string {
  const pairs = files.map(({ path, contents }) => [path, contents]);
  return createHash('sha256')
    .update(JSON.stringify(pairs), 'utf8')
    .digest('hex');
}

function packagesFor(approved: Connector[]) {
  const packageFor = (platform: 'windows' | 'macos' | 'linux') => {
    const files = new RecordingPolicyFiles().render(approved, platform);
    return { digest: digestOf(files), files };
  };
  return {
    windows: packageFor('windows'),
    macos: packageFor('macos'),
    linux: packageFor('linux'),
  };
}

describe('GetPolicyFiles', () => {
  let ports: PolicyPorts;
  let getPolicyFiles: GetPolicyFiles;

  const newInstance = () =>
    new GetPolicyFiles(ports.policies, ports.catalog, ports.files);

  beforeEach(() => {
    ports = createPolicyPorts();
    getPolicyFiles = newInstance();
  });

  it('packs version 0 with nothing approved for every platform', async () => {
    await expect(getPolicyFiles.execute()).resolves.toEqual({
      version: 0,
      packages: packagesFor([]),
    });
  });

  it('packs the approved connectors of the current version by id', async () => {
    ports.catalog.rename('canva', 'Візуальна Canva 🎨');
    await publish(ports, ['figma']);
    await publish(ports, ['slack', 'figma', 'canva']);

    await expect(getPolicyFiles.execute()).resolves.toEqual({
      version: 2,
      packages: packagesFor([
        { ...canva, name: 'Візуальна Canva 🎨' },
        figma,
        slack,
      ]),
    });
  });

  it('leaves out an approved connector that left the catalog', async () => {
    await publish(ports, ['slack', 'figma']);
    ports.catalog.remove('slack');

    await expect(getPolicyFiles.execute()).resolves.toEqual({
      version: 1,
      packages: packagesFor([figma]),
    });
  });

  it('gives the same connectors the same digest under another version', async () => {
    await publish(ports, ['slack']);
    const first = await getPolicyFiles.execute();
    await publish(ports, ['slack', 'figma']);
    const second = await getPolicyFiles.execute();
    await publish(ports, ['slack']);
    const third = await getPolicyFiles.execute();

    expect(second.packages.linux.digest).not.toBe(first.packages.linux.digest);
    expect(third).toEqual({ version: 3, packages: first.packages });
  });

  it('packs changed catalog data again under the same version', async () => {
    await publish(ports, ['slack']);
    await getPolicyFiles.execute();
    ports.catalog.rename('slack', 'Slack Enterprise');

    await expect(getPolicyFiles.execute()).resolves.toEqual({
      version: 1,
      packages: packagesFor([{ ...slack, name: 'Slack Enterprise' }]),
    });
  });

  it('never confuses a path with contents', async () => {
    const render = vi.spyOn(ports.files, 'render');
    render.mockReturnValue([{ path: 'ab', contents: 'c' }]);
    const first = await newInstance().execute();
    render.mockReturnValue([{ path: 'a', contents: 'bc' }]);
    const second = await newInstance().execute();

    expect(second.version).toBe(first.version);
    expect(second.packages.linux.digest).not.toBe(first.packages.linux.digest);
  });

  it('renders the same connectors once for each platform', async () => {
    await publish(ports, ['slack']);

    const simultaneous = await Promise.all([
      getPolicyFiles.execute(),
      getPolicyFiles.execute(),
      getPolicyFiles.execute(),
    ]);
    ports.catalog.rename('linear', 'Not approved, so not rendered');
    const later = await getPolicyFiles.execute();

    expect(ports.files.renderedFor.toSorted()).toEqual([
      'linux',
      'macos',
      'windows',
    ]);
    for (const result of [...simultaneous, later]) {
      expect(result).toEqual({ version: 1, packages: packagesFor([slack]) });
    }
  });

  it('gives remembered files the current version', async () => {
    await publish(ports, ['slack']);
    const { packages } = await getPolicyFiles.execute();
    await publish(ports, ['slack', 'figma']);
    await publish(ports, ['slack']);

    await expect(getPolicyFiles.execute()).resolves.toEqual({
      version: 3,
      packages,
    });
    expect(ports.files.renderedFor).toHaveLength(3);
  });
});
