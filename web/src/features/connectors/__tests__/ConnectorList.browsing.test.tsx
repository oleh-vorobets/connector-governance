import { fireEvent, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  announced,
  filter,
  press,
  renderList,
  resetPage,
  rowOf,
  searchBox,
  searchFor,
  shownConnectors,
  switchOf,
} from './renderConnectorList';

const openAt = (url: string) => {
  window.history.replaceState(null, '', url);
  renderList();
};

const parameters = () =>
  Object.fromEntries(new URLSearchParams(window.location.search));

beforeEach(resetPage);

describe('ConnectorList rows', () => {
  it('shows one row per connector, in the given order', () => {
    renderList();

    const names = screen
      .getAllByRole('rowheader')
      .map(
        ({ textContent }) => /Slack|Figma|Jira/.exec(textContent ?? '')?.[0],
      );
    expect(names).toEqual(['Slack', 'Figma', 'Jira']);
  });

  it('describes a connector by name, summary, address, and publisher', () => {
    renderList();

    const row = within(rowOf('Slack'));
    expect(row.getByRole('rowheader')).toHaveTextContent('Slack');
    expect(row.getByText('Search messages and channels')).toBeVisible();
    expect(row.getByText('mcp.slack.com/mcp')).toBeVisible();
    expect(row.getByText('Salesforce')).toBeVisible();
  });

  it('shows the state as a switch and in words', () => {
    renderList();

    expect(switchOf('Figma')).toBeChecked();
    expect(within(rowOf('Figma')).getByText('Approved')).toBeVisible();
    expect(switchOf('Slack')).not.toBeChecked();
    expect(within(rowOf('Slack')).getByText('Blocked')).toBeVisible();
  });

  it('says "Never" only for a connector that has not changed yet', () => {
    renderList();

    expect(within(rowOf('Slack')).getByText('Never')).toBeVisible();
    expect(within(rowOf('Figma')).queryByText('Never')).not.toBeInTheDocument();
  });
});

describe('ConnectorList search and filter', () => {
  it.each([
    { part: 'name', search: 'jir', found: 'Jira' },
    { part: 'summary', search: 'design files', found: 'Figma' },
    { part: 'address', search: 'mcp.slack', found: 'Slack' },
    { part: 'publisher', search: 'salesf', found: 'Slack' },
    { part: 'name in other case', search: 'JIRA', found: 'Jira' },
    { part: 'name between spaces', search: '  jira ', found: 'Jira' },
  ])('finds a connector by its $part', ({ search, found }) => {
    renderList();

    searchFor(search);

    expect(shownConnectors()).toEqual([found]);
  });

  it('shows all connectors until a state is chosen', () => {
    renderList();
    expect(filter('All')).toBeChecked();
    expect(shownConnectors()).toEqual(['Slack', 'Figma', 'Jira']);

    fireEvent.click(filter('Approved'));
    expect(filter('Approved')).toBeChecked();
    expect(shownConnectors()).toEqual(['Figma']);

    fireEvent.click(filter('Blocked'));
    expect(shownConnectors()).toEqual(['Slack', 'Jira']);
  });

  it('combines the search with the filter', () => {
    renderList();

    fireEvent.click(filter('Blocked'));
    searchFor('atlassian');

    expect(shownConnectors()).toEqual(['Jira']);
  });

  it('announces how many connectors are shown', () => {
    renderList();
    expect(announced()).toContain('Showing 3 of 3 connectors');

    searchFor('figma');

    expect(announced()).toContain('Showing 1 of 3 connectors');
  });
});

describe('ConnectorList in the page address', () => {
  it('keeps the search and the filter there without a new history entry', () => {
    openAt('/en?view=compact');
    const entries = window.history.length;

    searchFor('atlassian');
    fireEvent.click(filter('Blocked'));

    expect(window.location.pathname).toBe('/en');
    expect(parameters()).toEqual({
      view: 'compact',
      search: 'atlassian',
      status: 'blocked',
    });
    expect(window.history.length).toBe(entries);
  });

  it('removes a parameter that is back at its default', () => {
    openAt('/en?view=compact&search=figma&status=approved');

    searchFor('');
    expect(parameters()).toEqual({ view: 'compact', status: 'approved' });

    fireEvent.click(filter('All'));
    expect(parameters()).toEqual({ view: 'compact' });
  });

  it('starts from the search and the filter in the address', () => {
    openAt('/en?search=atlassian&status=blocked');

    expect(searchBox()).toHaveValue('atlassian');
    expect(filter('Blocked')).toBeChecked();
    expect(shownConnectors()).toEqual(['Jira']);
  });

  it('shows all connectors for an unknown status', () => {
    openAt('/en?status=silent');

    expect(filter('All')).toBeChecked();
    expect(shownConnectors()).toEqual(['Slack', 'Figma', 'Jira']);
  });
});

describe('ConnectorList without a match', () => {
  it('says so instead of showing an empty table', () => {
    renderList();

    searchFor('dropbox');

    expect(
      screen.getByRole('heading', { name: 'No connectors found' }),
    ).toBeVisible();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('brings every row back and returns to the search box', () => {
    openAt('/en?search=dropbox&status=approved');

    press('Clear search and filter');

    expect(shownConnectors()).toEqual(['Slack', 'Figma', 'Jira']);
    expect(searchBox()).toHaveValue('');
    expect(filter('All')).toBeChecked();
    expect(parameters()).toEqual({});
    expect(searchBox()).toHaveFocus();
  });
});
