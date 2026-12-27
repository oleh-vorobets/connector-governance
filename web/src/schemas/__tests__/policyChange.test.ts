import { describe, expect, it } from 'vitest';
import { readPolicyChange } from '@/schemas/policyChange';

const connectorIds = (count: number) =>
  Array.from({ length: count }, (_, index) => `connector-${index}`);

describe('readPolicyChange with a valid change', () => {
  it('returns the version and the connector ids', () => {
    expect(
      readPolicyChange({
        basedOnVersion: 7,
        approvedConnectorIds: ['github', 'slack'],
      }),
    ).toEqual({ basedOnVersion: 7, approvedConnectorIds: ['github', 'slack'] });
  });

  it('drops every other field', () => {
    expect(
      readPolicyChange({
        basedOnVersion: 7,
        approvedConnectorIds: ['slack'],
        publishedBy: 'someone@else.test',
      }),
    ).toStrictEqual({ basedOnVersion: 7, approvedConnectorIds: ['slack'] });
  });

  it('accepts version 0, before the first publication', () => {
    expect(
      readPolicyChange({ basedOnVersion: 0, approvedConnectorIds: ['slack'] }),
    ).toEqual({ basedOnVersion: 0, approvedConnectorIds: ['slack'] });
  });

  it('accepts an empty list, which blocks every connector', () => {
    expect(
      readPolicyChange({ basedOnVersion: 7, approvedConnectorIds: [] }),
    ).toEqual({ basedOnVersion: 7, approvedConnectorIds: [] });
  });

  it('accepts exactly 1000 connectors', () => {
    const change = readPolicyChange({
      basedOnVersion: 7,
      approvedConnectorIds: connectorIds(1000),
    });

    expect(change?.approvedConnectorIds).toHaveLength(1000);
  });
});

describe('readPolicyChange with an invalid change', () => {
  it.each([
    { name: 'null', input: null },
    { name: 'undefined', input: undefined },
    { name: 'a string', input: 'slack' },
  ])('returns undefined for $name', ({ input }) => {
    expect(readPolicyChange(input)).toBeUndefined();
  });

  it.each([
    { name: 'missing', version: {} },
    { name: 'negative', version: { basedOnVersion: -1 } },
    { name: 'fractional', version: { basedOnVersion: 1.5 } },
    { name: 'a string', version: { basedOnVersion: '7' } },
  ])('returns undefined when the version is $name', ({ version }) => {
    expect(
      readPolicyChange({ ...version, approvedConnectorIds: ['slack'] }),
    ).toBeUndefined();
  });

  it.each([
    { name: 'are missing', ids: {} },
    { name: 'are not an array', ids: { approvedConnectorIds: 'slack' } },
    {
      name: 'contain a non-string',
      ids: { approvedConnectorIds: ['slack', 7] },
    },
    {
      name: 'contain an empty string',
      ids: { approvedConnectorIds: ['slack', ''] },
    },
    {
      name: 'are more than 1000',
      ids: { approvedConnectorIds: connectorIds(1001) },
    },
  ])('returns undefined when the connector ids $name', ({ ids }) => {
    expect(readPolicyChange({ basedOnVersion: 7, ...ids })).toBeUndefined();
  });
});
