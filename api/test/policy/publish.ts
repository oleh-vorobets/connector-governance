import { PublishPolicy } from '../../src/modules/policy/application/use-cases/publish-policy.js';
import type { Policy } from '../../src/modules/policy/domain/policy.js';
import type { PolicyPorts } from './policy-ports.js';

/** Publishes on top of whatever version is current. */
export async function publish(
  { policies, catalog, publishers, clock }: PolicyPorts,
  approvedConnectorIds: string[],
  at = '2026-03-01T09:00:00.000Z',
): Promise<Policy> {
  clock.set(at);
  const current = await policies.findCurrent();
  return new PublishPolicy(policies, catalog, publishers, clock).execute({
    basedOnVersion: current?.version ?? 0,
    approvedConnectorIds,
    administratorId: 'administrator-1',
  });
}
