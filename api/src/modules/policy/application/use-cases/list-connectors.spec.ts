import {
  createPolicyPorts,
  type PolicyPorts,
} from '../../../../../test/policy/policy-ports.js';
import { publish } from '../../../../../test/policy/publish.js';
import {
  canva,
  figma,
  linear,
  notion,
  slack,
} from '../../../../../test/policy/sample-connectors.js';
import { ListConnectors } from './list-connectors.js';

describe('ListConnectors', () => {
  let ports: PolicyPorts;
  let listConnectors: ListConnectors;

  beforeEach(() => {
    ports = createPolicyPorts();
    listConnectors = new ListConnectors(ports.catalog, ports.policies);
  });

  it('lists the whole catalog by name, without regard to case, as blocked and never changed', async () => {
    ports.catalog.rename('figma', 'figma');

    const untouched = { approved: false, changedAt: null };
    await expect(listConnectors.execute()).resolves.toEqual([
      { ...canva, ...untouched },
      { ...figma, name: 'figma', ...untouched },
      { ...linear, ...untouched },
      { ...notion, ...untouched },
      { ...slack, ...untouched },
    ]);
  });

  it('follows the current policy and dates each connector by its own last change', async () => {
    await publish(ports, ['slack', 'figma'], '2026-03-01T09:00:00.000Z');
    await publish(ports, ['slack', 'notion'], '2026-03-02T09:00:00.000Z');

    const first = new Date('2026-03-01T09:00:00.000Z');
    const second = new Date('2026-03-02T09:00:00.000Z');
    await expect(listConnectors.execute()).resolves.toMatchObject([
      { id: 'canva', approved: false, changedAt: null },
      { id: 'figma', approved: false, changedAt: second },
      { id: 'linear', approved: false, changedAt: null },
      { id: 'notion', approved: true, changedAt: second },
      { id: 'slack', approved: true, changedAt: first },
    ]);
  });
});
