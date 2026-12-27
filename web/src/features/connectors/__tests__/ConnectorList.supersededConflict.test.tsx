import { act, screen } from '@testing-library/react';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { stubDialog } from '@/components/ui/__tests__/stubDialog';
import type { TPublishResult } from '@/features/connectors/ConnectorList/types';
import {
  press,
  pressPublish,
  publishChange,
  renderList,
  resetPage,
  texts,
  toggle,
} from './renderConnectorList';
import {
  changedSince,
  expectDropped,
  expectNoChanges,
} from './supersededDraft';

beforeAll(stubDialog);
beforeEach(resetPage);

describe('ConnectorList when publishing conflicts with a change to the same connector', () => {
  const { conflict } = texts.outcome;

  async function expectOnlyDropped() {
    await expectDropped('Slack');
    const alert = screen.getByRole('alert');
    expect(alert).not.toHaveTextContent(conflict.description);
    expect(alert).not.toHaveTextContent(conflict.nothingLeft);
    expectNoChanges();
  }

  it('says what was dropped when the conflict comes first', async () => {
    publishChange.mockResolvedValueOnce({ status: 'conflict' });
    const { receive } = renderList();
    toggle('Slack');
    press('Review and publish');
    await pressPublish();

    receive(changedSince('slack'), 15);

    await expectOnlyDropped();
  });

  it('says what was dropped when the newer list comes first', async () => {
    let answer: (result: TPublishResult) => void = () => undefined;
    publishChange.mockReturnValueOnce(
      new Promise((resolve) => {
        answer = resolve;
      }),
    );
    const { receive } = renderList();
    toggle('Slack');
    press('Review and publish');
    await pressPublish();

    receive(changedSince('slack'), 15);
    await act(async () => {
      answer({ status: 'conflict' });
      await Promise.resolve();
    });

    await expectOnlyDropped();
  });
});
