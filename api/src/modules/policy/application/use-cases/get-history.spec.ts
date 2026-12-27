import {
  createPolicyPorts,
  type PolicyPorts,
} from '../../../../../test/policy/policy-ports.js';
import { publish } from '../../../../../test/policy/publish.js';
import { GetHistory } from './get-history.js';

describe('GetHistory', () => {
  let ports: PolicyPorts;
  let getHistory: GetHistory;

  beforeEach(() => {
    ports = createPolicyPorts();
    getHistory = new GetHistory(ports.policies);
  });

  it('lists only what each version changed, by name, newest first', async () => {
    ports.catalog.rename('canva', 'Visual Canva');
    await publish(
      ports,
      ['canva', 'slack', 'figma'],
      '2026-03-01T09:00:00.000Z',
    );
    await publish(ports, ['slack', 'notion'], '2026-03-02T09:00:00.000Z');

    await expect(getHistory.execute()).resolves.toStrictEqual([
      {
        version: 2,
        publishedAt: new Date('2026-03-02T09:00:00.000Z'),
        publishedBy: 'admin@example.test',
        approved: [{ id: 'notion', name: 'Notion' }],
        blocked: [
          { id: 'figma', name: 'Figma' },
          { id: 'canva', name: 'Visual Canva' },
        ],
      },
      {
        version: 1,
        publishedAt: new Date('2026-03-01T09:00:00.000Z'),
        publishedBy: 'admin@example.test',
        approved: [
          { id: 'figma', name: 'Figma' },
          { id: 'slack', name: 'Slack' },
          { id: 'canva', name: 'Visual Canva' },
        ],
        blocked: [],
      },
    ]);
  });

  it('keeps the names from the time of publication', async () => {
    await publish(ports, ['slack', 'figma']);
    ports.catalog.rename('slack', 'Slack Enterprise');
    ports.catalog.remove('figma');

    await expect(getHistory.execute()).resolves.toMatchObject([
      {
        approved: [
          { id: 'figma', name: 'Figma' },
          { id: 'slack', name: 'Slack' },
        ],
      },
    ]);
  });

  it('shows a connector that left the catalog as blocked under its id', async () => {
    await publish(ports, ['slack', 'figma']);
    ports.catalog.remove('figma');
    await publish(ports, ['slack', 'canva']);

    const [newest] = await getHistory.execute();

    expect(newest).toMatchObject({
      version: 2,
      approved: [{ id: 'canva', name: 'Canva' }],
      blocked: [{ id: 'figma', name: 'figma' }],
    });
  });

  it('returns the newest 100 versions', async () => {
    for (let version = 1; version <= 101; version += 1) {
      await publish(ports, version % 2 ? ['slack'] : []);
    }

    const history = await getHistory.execute();

    expect(history).toHaveLength(100);
    expect(history.at(0)?.version).toBe(101);
    expect(history.at(-1)?.version).toBe(2);
  });
});
