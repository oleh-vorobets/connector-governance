import { within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  press,
  renderList,
  resetPage,
  rowOf,
  toggle,
  withApproved,
} from './renderConnectorList';

const stateTexts = [
  'Approved',
  'Blocked',
  'Will be approved',
  'Will be blocked',
];

/** Every state text in the row, so a leftover old one is noticed too. */
const statesOf = (name: string) =>
  stateTexts.filter((text) => within(rowOf(name)).queryByText(text));

beforeEach(resetPage);

describe('ConnectorList state text', () => {
  it.each([
    { name: 'Slack', published: 'Blocked', changed: 'Will be approved' },
    { name: 'Figma', published: 'Approved', changed: 'Will be blocked' },
  ])(
    'says "$changed" for $name only while the change is not published',
    ({ name, published, changed }) => {
      renderList();
      expect(statesOf(name)).toEqual([published]);

      toggle(name);
      expect(statesOf(name)).toEqual([changed]);
      expect(within(rowOf(name)).getByText('Not published')).toBeVisible();

      toggle(name);
      expect(statesOf(name)).toEqual([published]);
    },
  );

  it('leaves the other rows as published', () => {
    renderList();

    toggle('Slack');

    expect(statesOf('Slack')).toEqual(['Will be approved']);
    expect(statesOf('Figma')).toEqual(['Approved']);
    expect(statesOf('Jira')).toEqual(['Blocked']);
  });

  it('returns to the published state when the changes are discarded', () => {
    renderList();
    toggle('Slack');
    toggle('Figma');
    expect(statesOf('Slack')).toEqual(['Will be approved']);
    expect(statesOf('Figma')).toEqual(['Will be blocked']);

    press('Discard');

    expect(statesOf('Slack')).toEqual(['Blocked']);
    expect(statesOf('Figma')).toEqual(['Approved']);
  });

  it('shows the new state as published once the policy contains it', () => {
    const { receive } = renderList();
    toggle('Slack');
    toggle('Figma');
    expect(statesOf('Slack')).toEqual(['Will be approved']);
    expect(statesOf('Figma')).toEqual(['Will be blocked']);

    receive(withApproved('slack'), 15);

    expect(statesOf('Slack')).toEqual(['Approved']);
    expect(statesOf('Figma')).toEqual(['Blocked']);
  });
});
