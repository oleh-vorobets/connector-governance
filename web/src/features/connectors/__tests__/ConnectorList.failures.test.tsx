import { act, screen, waitFor, within } from '@testing-library/react';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { stubDialog } from '@/components/ui/__tests__/stubDialog';
import type { TPublishResult } from '@/features/connectors/ConnectorList/types';
import {
  announced,
  dialog,
  press,
  pressPublish,
  publishChange,
  renderList,
  resetPage,
  switchOf,
  texts,
  toggle,
  withApproved,
} from './renderConnectorList';

async function publish(...names: string[]) {
  const page = renderList();
  names.forEach(toggle);
  press('Review and publish');
  await pressPublish();
  return page;
}

const alertInDialog = () => within(dialog()).findByRole('alert');

beforeAll(stubDialog);
beforeEach(resetPage);

describe('ConnectorList when someone else published first', () => {
  const { conflict } = texts.outcome;

  beforeEach(() => {
    publishChange.mockResolvedValueOnce({ status: 'conflict' });
  });

  it('explains it and keeps the changes that still make a difference', async () => {
    const { receive } = await publish('Slack', 'Figma');

    receive(withApproved('jira'), 15);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(conflict.title);
    expect(alert).toHaveTextContent(conflict.description);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(announced()).toContain('1 unpublished change');
    expect(switchOf('Slack')).toBeChecked();
    expect(switchOf('Jira')).toBeChecked();
  });

  it('publishes the remaining change on top of the other policy', async () => {
    const { receive } = await publish('Slack', 'Figma');
    receive(withApproved('jira'), 15);
    await screen.findByRole('alert');
    publishChange.mockResolvedValueOnce({ status: 'published', version: 16 });

    press('Review and publish');
    expect(dialog()).toHaveAccessibleName('Publish 1 change?');
    await pressPublish();

    expect(publishChange).toHaveBeenCalledTimes(2);
    expect(publishChange).toHaveBeenLastCalledWith({
      basedOnVersion: 15,
      approvedConnectorIds: ['slack', 'jira'],
    });
  });

  it('says that nothing is left when the other policy has every change', async () => {
    const { receive } = await publish('Slack');

    receive(withApproved('slack', 'figma'), 15);

    const alert = await screen.findByRole('alert');
    await waitFor(() => expect(alert).toHaveTextContent(conflict.nothingLeft));
    expect(alert).not.toHaveTextContent(conflict.description);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByText(/unpublished change/)).not.toBeInTheDocument();
  });
});

describe('ConnectorList when the changes are rejected', () => {
  it('returns to the list with an explanation and the changes', async () => {
    publishChange.mockResolvedValue({ status: 'rejected' });

    await publish('Slack');

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(texts.outcome.rejected.title);
    expect(alert).toHaveTextContent(texts.outcome.rejected.description);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(switchOf('Slack')).toBeChecked();
    expect(announced()).toContain('1 unpublished change');
  });
});

describe('ConnectorList when the session has ended', () => {
  const { sessionEnded } = texts.outcome;

  beforeEach(() => {
    publishChange.mockResolvedValue({ status: 'sessionEnded' });
  });

  it('offers to sign in from the open review', async () => {
    await publish('Slack');

    const alert = await alertInDialog();
    expect(alert).toHaveTextContent(sessionEnded.title);
    expect(alert).toHaveTextContent(sessionEnded.description);
    expect(
      within(alert).getByRole('link', { name: 'Sign in' }),
    ).toHaveAttribute('href', '/en/login');
  });

  it('still has the changes after signing in again', async () => {
    const { unmount } = await publish('Slack');
    await alertInDialog();

    unmount();
    renderList();

    expect(switchOf('Slack')).toBeChecked();
    expect(announced()).toContain('1 unpublished change');
  });
});

describe('ConnectorList when the service does not respond', () => {
  const { unavailable } = texts.outcome;

  const failures = [
    {
      failure: 'the action reports it',
      fail: () =>
        publishChange.mockResolvedValueOnce({ status: 'unavailable' }),
    },
    {
      failure: 'the browser is offline',
      fail: () =>
        publishChange.mockRejectedValueOnce(new TypeError('Failed to fetch')),
    },
  ];

  it.each(failures)(
    'explains it in the open review and keeps the changes when $failure',
    async ({ fail }) => {
      fail();

      await publish('Slack');

      const alert = await alertInDialog();
      expect(alert).toHaveTextContent(unavailable.title);
      expect(alert).toHaveTextContent(unavailable.description);
      expect(switchOf('Slack')).toBeChecked();
      expect(announced()).toContain('1 unpublished change');
    },
  );

  it.each(failures)(
    'can try again, without the old alert, when $failure',
    async ({ fail }) => {
      fail();
      await publish('Slack');
      await alertInDialog();
      let answer: (result: TPublishResult) => void = () => {};
      publishChange.mockReturnValueOnce(
        new Promise((resolve) => {
          answer = resolve;
        }),
      );

      await pressPublish();

      expect(publishChange).toHaveBeenCalledTimes(2);
      expect(dialog()).toBeVisible();
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      await act(() => Promise.resolve(answer({ status: 'unavailable' })));
      expect(await alertInDialog()).toHaveTextContent(unavailable.title);
    },
  );
});
