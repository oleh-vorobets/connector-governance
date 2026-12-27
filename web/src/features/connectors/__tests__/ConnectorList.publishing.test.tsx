import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { stubDialog } from '@/components/ui/__tests__/stubDialog';
import type { TPublishResult } from '@/features/connectors/ConnectorList/types';
import {
  announced,
  button,
  dialog,
  press,
  pressPublish,
  publishChange,
  renderList,
  resetPage,
  searchFor,
  switchOf,
  texts,
  toggle,
  withApproved,
} from './renderConnectorList';

function review(...names: string[]) {
  names.forEach(toggle);
  press('Review and publish');
}

const group = (name: string) => within(dialog()).queryByRole('list', { name });

const namesIn = (name: string) =>
  within(within(dialog()).getByRole('list', { name }))
    .getAllByRole('listitem')
    .map(({ textContent }) => textContent);

beforeAll(stubDialog);
beforeEach(resetPage);

describe('ConnectorList review', () => {
  it('lists what will be approved and what will be blocked', () => {
    renderList();

    review('Slack', 'Figma');

    expect(dialog()).toHaveAccessibleName('Publish 2 changes?');
    expect(namesIn('Will be approved')).toEqual(['Slack']);
    expect(namesIn('Will be blocked')).toEqual(['Figma']);
    expect(dialog()).toHaveTextContent(texts.review.scope);
    expect(dialog()).toHaveTextContent(texts.review.openChats);
  });

  it('leaves out blocking when everything will be approved', () => {
    renderList();

    review('Slack');

    expect(dialog()).toHaveAccessibleName('Publish 1 change?');
    expect(namesIn('Will be approved')).toEqual(['Slack']);
    expect(group('Will be blocked')).not.toBeInTheDocument();
    expect(dialog()).toHaveTextContent(texts.review.scope);
    expect(dialog()).not.toHaveTextContent(texts.review.openChats);
  });

  it('leaves out approving when everything will be blocked', () => {
    renderList();

    review('Figma');

    expect(namesIn('Will be blocked')).toEqual(['Figma']);
    expect(group('Will be approved')).not.toBeInTheDocument();
    expect(dialog()).toHaveTextContent(texts.review.openChats);
  });

  it('includes the changes that the search hides', () => {
    renderList();
    toggle('Slack');
    searchFor('figma');

    review('Figma');

    expect(namesIn('Will be approved')).toEqual(['Slack']);
    expect(namesIn('Will be blocked')).toEqual(['Figma']);
  });

  it('goes back to the list with the changes kept', () => {
    renderList();
    review('Slack');

    press('Back to the list');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(switchOf('Slack')).toBeChecked();
    expect(announced()).toContain('1 unpublished change');
    expect(publishChange).not.toHaveBeenCalled();
  });
});

describe('ConnectorList publishing', () => {
  it.each([
    { changed: ['Jira', 'Slack'], approved: ['slack', 'figma', 'jira'] },
    { changed: ['Figma', 'Jira'], approved: ['jira'] },
    { changed: ['Figma'], approved: [] },
  ])(
    'sends the whole new policy after switching $changed',
    async ({ changed, approved }) => {
      publishChange.mockResolvedValue({ status: 'published', version: 15 });
      renderList();
      review(...changed);

      await pressPublish();

      expect(publishChange.mock.calls).toEqual([
        [{ basedOnVersion: 14, approvedConnectorIds: approved }],
      ]);
    },
  );

  it('is busy and ignores a second click until there is an answer', async () => {
    let answer: (result: TPublishResult) => void = () => {};
    publishChange.mockReturnValue(
      new Promise((resolve) => {
        answer = resolve;
      }),
    );
    renderList();
    review('Slack');

    await pressPublish();
    expect(button('Publish')).toHaveAttribute('aria-busy', 'true');
    fireEvent.click(button('Publish'));
    await act(() => Promise.resolve(answer({ status: 'unavailable' })));

    await waitFor(() =>
      expect(button('Publish')).not.toHaveAttribute('aria-busy', 'true'),
    );
    expect(publishChange).toHaveBeenCalledTimes(1);
  });
});

describe('ConnectorList after publishing', () => {
  const confirmation =
    'Version 15 is published. Computers confirm it one by one as they check in.';

  async function publishSlack() {
    publishChange.mockResolvedValue({ status: 'published', version: 15 });
    const { receive } = renderList();
    review('Slack');
    await pressPublish();
    receive(withApproved('slack', 'figma'), 15);
    await screen.findByText(confirmation);
  }

  it('closes the review and has nothing left to publish', async () => {
    await publishSlack();

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(switchOf('Slack')).toBeChecked();
    expect(screen.queryByText('Not published')).not.toBeInTheDocument();
    expect(screen.queryByText(/unpublished change/)).not.toBeInTheDocument();
  });

  it('shows the confirmation and moves the focus to it', async () => {
    await publishSlack();

    expect(screen.getByText(confirmation)).toBeVisible();
    // The body contains the text too, so both checks need the same moment.
    await waitFor(() => {
      expect(document.body).not.toHaveFocus();
      expect(document.activeElement).toHaveTextContent(confirmation);
    });
  });

  it('removes the confirmation with the next change', async () => {
    await publishSlack();

    toggle('Jira');

    expect(screen.queryByText(confirmation)).not.toBeInTheDocument();
    expect(announced()).toContain('1 unpublished change');
  });
});
