import {
  createPolicyPorts,
  type PolicyPorts,
} from '../../../../../test/policy/policy-ports.js';
import { publish } from '../../../../../test/policy/publish.js';
import { GetPolicy } from './get-policy.js';

describe('GetPolicy', () => {
  let ports: PolicyPorts;
  let getPolicy: GetPolicy;

  beforeEach(() => {
    ports = createPolicyPorts();
    getPolicy = new GetPolicy(ports.policies, ports.catalog);
  });

  it('returns version 0 with nothing approved before the first publication', async () => {
    await expect(getPolicy.execute()).resolves.toStrictEqual({
      version: 0,
      publishedAt: null,
      publishedBy: null,
      approvedConnectorIds: [],
    });
  });

  it('returns the newest policy', async () => {
    await publish(ports, ['slack'], '2026-03-01T09:00:00.000Z');
    await publish(ports, ['figma', 'canva'], '2026-03-02T09:00:00.000Z');

    await expect(getPolicy.execute()).resolves.toStrictEqual({
      version: 2,
      publishedAt: new Date('2026-03-02T09:00:00.000Z'),
      publishedBy: 'admin@example.test',
      approvedConnectorIds: ['canva', 'figma'],
    });
  });

  it('leaves out an approved connector that left the catalog', async () => {
    await publish(ports, ['slack', 'figma'], '2026-03-01T09:00:00.000Z');
    ports.catalog.remove('figma');

    await expect(getPolicy.execute()).resolves.toStrictEqual({
      version: 1,
      publishedAt: new Date('2026-03-01T09:00:00.000Z'),
      publishedBy: 'admin@example.test',
      approvedConnectorIds: ['slack'],
    });
  });
});
