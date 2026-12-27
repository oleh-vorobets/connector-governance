import { fireEvent, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  announced,
  button,
  connectors,
  filter,
  press,
  publishChange,
  renderList,
  resetPage,
  rowOf,
  searchFor,
  shownConnectors,
  switchOf,
  toggle,
  withApproved,
} from './renderConnectorList';

function expectNoBar() {
  expect(screen.queryByText(/unpublished change/)).not.toBeInTheDocument();
  for (const name of ['Discard', 'Review and publish'])
    expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
}

beforeEach(resetPage);

describe('ConnectorList draft', () => {
  it('offers nothing to publish without a change', () => {
    renderList();

    expect(switchOf('Slack')).toBeInTheDocument();
    expectNoBar();
  });

  it('shows a change at once and marks it as not published', () => {
    renderList();

    toggle('Slack');

    const row = within(rowOf('Slack'));
    expect(switchOf('Slack')).toBeChecked();
    expect(row.getByText('Will be approved')).toBeVisible();
    expect(row.getByText('Not published')).toBeVisible();
    expect(screen.getAllByText('Not published')).toHaveLength(1);
    expect(publishChange).not.toHaveBeenCalled();
  });

  it('counts the changes and offers to discard or publish them', () => {
    renderList();

    toggle('Slack');
    expect(announced()).toContain('1 unpublished change');
    expect(button('Discard')).toBeVisible();
    expect(button('Review and publish')).toBeVisible();

    toggle('Figma');
    expect(announced()).toContain('2 unpublished changes');
  });

  it('forgets a change that is switched back', () => {
    renderList();

    toggle('Slack');
    toggle('Slack');

    expect(switchOf('Slack')).not.toBeChecked();
    expect(screen.queryByText('Not published')).not.toBeInTheDocument();
    expectNoBar();
  });

  it('keeps a change that the search hides', () => {
    renderList();
    toggle('Slack');

    searchFor('figma');
    expect(shownConnectors()).toEqual(['Figma']);
    expect(announced()).toContain('1 unpublished change');

    searchFor('');
    expect(switchOf('Slack')).toBeChecked();
  });

  it('lists a changed connector under its published and its new state', () => {
    renderList();
    fireEvent.click(filter('Blocked'));

    toggle('Slack');
    expect(shownConnectors()).toEqual(['Slack', 'Jira']);

    fireEvent.click(filter('Approved'));
    expect(shownConnectors()).toEqual(['Slack', 'Figma']);
    expect(switchOf('Slack')).toBeChecked();
  });

  it('is still there after leaving the page and coming back', () => {
    const { unmount } = renderList();
    toggle('Slack');
    toggle('Figma');

    unmount();
    renderList();

    expect(switchOf('Slack')).toBeChecked();
    expect(switchOf('Figma')).not.toBeChecked();
    expect(announced()).toContain('2 unpublished changes');
  });
});

describe('ConnectorList discarding', () => {
  it('returns to the published policy and says so', () => {
    renderList();
    toggle('Slack');
    toggle('Figma');

    press('Discard');

    expect(switchOf('Slack')).not.toBeChecked();
    expect(switchOf('Figma')).toBeChecked();
    expect(screen.queryByText('Not published')).not.toBeInTheDocument();
    expectNoBar();
    expect(announced()).toContain('Changes discarded.');
  });

  it('does not lose the keyboard focus', () => {
    renderList();
    toggle('Slack');

    press('Discard');

    expectNoBar();
    expect(document.body).not.toHaveFocus();
  });

  it('does not bring the changes back on the next visit', () => {
    const { unmount } = renderList();
    toggle('Slack');
    press('Discard');

    unmount();
    renderList();

    expect(switchOf('Slack')).not.toBeChecked();
    expectNoBar();
  });
});

describe('ConnectorList draft under a newer policy', () => {
  it('drops a change that the policy already contains, for good', () => {
    const { receive } = renderList();
    toggle('Slack');

    receive(withApproved('slack', 'figma'), 15);
    expect(switchOf('Slack')).toBeChecked();
    expect(screen.queryByText('Not published')).not.toBeInTheDocument();
    expectNoBar();

    receive(withApproved('figma'), 16);
    expect(switchOf('Slack')).not.toBeChecked();
    expectNoBar();
  });

  it('does not count a connector that left the list', () => {
    const { receive } = renderList();
    toggle('Slack');
    toggle('Jira');

    receive(
      connectors.filter(({ id }) => id !== 'slack'),
      14,
    );

    expect(announced()).toContain('1 unpublished change');
    expect(switchOf('Jira')).toBeChecked();
  });
});
