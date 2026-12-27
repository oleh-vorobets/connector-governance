import { describe, expect, it } from 'vitest';
import { withPolicy } from '@/features/connectors/ConnectorList/utils';
import type { TConnector, TPolicy } from '@/services/policy';

const connector = (id: string, approved: boolean): TConnector => ({
  id,
  name: `Name of ${id}`,
  publisher: 'Acme',
  category: 'Development',
  summary: `Summary of ${id}`,
  address: `https://${id}.example/mcp`,
  approved,
  changedAt: '2026-12-01T09:30:00.000Z',
});

const policyApproving = (...approvedConnectorIds: string[]): TPolicy => ({
  version: 8,
  publishedAt: '2026-12-02T09:30:00.000Z',
  publishedBy: 'admin@acme.test',
  approvedConnectorIds,
});

describe('withPolicy, when someone published between the two requests', () => {
  it('takes every approval from the policy and keeps the rest and the order', () => {
    const connectors = [
      connector('slack', true),
      connector('github', false),
      connector('asana', true),
      connector('notion', false),
    ];

    expect(withPolicy(connectors, policyApproving('asana', 'github'))).toEqual([
      connector('slack', false),
      connector('github', true),
      connector('asana', true),
      connector('notion', false),
    ]);
  });

  it('adds nothing for an approved id that is not in the list', () => {
    expect(
      withPolicy([connector('slack', false)], policyApproving('slack', 'gone')),
    ).toEqual([connector('slack', true)]);
  });
});
