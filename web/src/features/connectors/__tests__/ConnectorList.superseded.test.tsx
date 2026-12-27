import { screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  announced,
  renderList,
  resetPage,
  rowOf,
  searchBox,
  switchOf,
  toggle,
} from './renderConnectorList';
import {
  DRAFT_KEY,
  changedSince,
  expectDropped,
  expectNoChanges,
  storedDraft,
} from './supersededDraft';

beforeEach(resetPage);

describe('ConnectorList when someone else has changed the same connector', () => {
  it('drops the choice for good and says so', async () => {
    const { receive, unmount } = renderList();
    toggle('Slack');

    receive(changedSince('slack'), 15);

    await expectDropped('Slack');
    expect(switchOf('Slack')).not.toBeChecked();
    expectNoChanges();

    unmount();
    renderList(changedSince('slack'), 15);
    expect(switchOf('Slack')).not.toBeChecked();
    expectNoChanges();
  });

  it('drops a stored choice when the page is opened later', async () => {
    const { unmount } = renderList();
    toggle('Slack');
    unmount();

    renderList(changedSince('slack'), 15);

    await expectDropped('Slack');
    expect(switchOf('Slack')).not.toBeChecked();
    expectNoChanges();
  });

  it('names the dropped connectors in list order and keeps the other changes', async () => {
    const { receive } = renderList();
    toggle('Jira');
    toggle('Figma');
    toggle('Slack');

    receive(changedSince('slack', 'jira'), 15);

    await expectDropped('Slack and Jira');
    expect(switchOf('Slack')).not.toBeChecked();
    expect(switchOf('Jira')).not.toBeChecked();
    expect(switchOf('Figma')).not.toBeChecked();
    expect(within(rowOf('Figma')).getByText('Not published')).toBeVisible();
    expect(announced()).toContain('1 unpublished change');
  });

  it('removes the message when the administrator toggles a connector', async () => {
    const { receive } = renderList();
    toggle('Slack');
    receive(changedSince('slack'), 15);
    await expectDropped('Slack');

    toggle('Jira');

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(announced()).toContain('1 unpublished change');
  });

  it('leaves the focus in the search field', async () => {
    const { receive } = renderList();
    toggle('Slack');
    searchBox().focus();

    receive(changedSince('slack'), 15);

    await expectDropped('Slack');
    expect(searchBox()).toHaveFocus();
  });
});

describe('ConnectorList when nothing was superseded', () => {
  it('drops a choice that the newer policy contains without a message', () => {
    const { receive } = renderList();
    toggle('Slack');

    receive(
      changedSince('slack').map((connector) =>
        connector.id === 'slack' ? { ...connector, approved: true } : connector,
      ),
      15,
    );

    expect(switchOf('Slack')).toBeChecked();
    expectNoChanges();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('keeps a choice when only other connectors have changed', () => {
    const { receive } = renderList();
    toggle('Slack');

    receive(changedSince('jira'), 15);

    expect(switchOf('Slack')).toBeChecked();
    expect(announced()).toContain('1 unpublished change');
    expect(storedDraft()).toEqual({ slack: { wanted: true, changedAt: null } });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('drops an entry in the old format without a message', async () => {
    sessionStorage.setItem(DRAFT_KEY, '{"slack":true}');

    renderList();

    await waitFor(() => expect(sessionStorage.getItem(DRAFT_KEY)).toBeNull());
    expect(switchOf('Slack')).not.toBeChecked();
    expectNoChanges();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
