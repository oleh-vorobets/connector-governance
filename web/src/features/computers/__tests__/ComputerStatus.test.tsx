import { describe, expect, it } from 'vitest';
import {
  cellOf,
  renderComputer,
  rowOf,
  textOf,
  timesIn,
} from './renderComputerList';

const RESTORED = 'Policy files were changed, and the agent restored them';

describe('ComputerListView status', () => {
  it.each([
    {
      status: 'outstanding',
      appliedVersion: 13,
      word: 'Outstanding',
      explanation: ['Version 13 is still in force.'],
    },
    {
      status: 'outstanding',
      appliedVersion: null,
      word: 'Outstanding',
      explanation: ['No policy has reached it yet.'],
    },
    {
      status: 'failed',
      appliedVersion: 13,
      word: 'Failed',
      explanation: [
        'The newest policy could not be applied. Version 13 is still in force.',
      ],
    },
    {
      status: 'failed',
      appliedVersion: null,
      word: 'Failed',
      explanation: [
        'The newest policy is not fully applied yet. The agent keeps trying.',
      ],
    },
    {
      status: 'silent',
      appliedVersion: 13,
      word: 'Silent',
      explanation: [
        'No check-in for 24 hours.',
        'It last reported version 13.',
      ],
    },
    {
      status: 'silent',
      appliedVersion: null,
      word: 'Silent',
      explanation: ['No check-in for 24 hours.', 'It never reported a policy.'],
    },
    {
      status: 'silent',
      appliedVersion: 14,
      word: 'Silent',
      explanation: ['No check-in for 24 hours.'],
    },
    {
      status: 'confirmed',
      appliedVersion: 14,
      word: 'Confirmed',
      explanation: [],
    },
  ] as const)(
    'explains $status with version $appliedVersion',
    ({ status, appliedVersion, word, explanation }) => {
      renderComputer({ name: 'LT-1', status, appliedVersion });

      let rest = textOf(cellOf('LT-1', 'Status'));
      for (const text of [word, ...explanation]) {
        expect(rest).toContain(text);
        rest = rest.replace(text, '');
      }
      expect(rest).not.toMatch(/version|policy|check-in/i);
    },
  );

  it('says when the agent restored changed policy files', () => {
    const restoredAt = '2026-03-07T05:20:00.000Z';
    renderComputer({ name: 'LT-1', restoredAt });

    expect(textOf(rowOf('LT-1'))).toContain(RESTORED);
    expect(timesIn(rowOf('LT-1'))).toContain(restoredAt);
  });

  it('does not mention restored files when nothing was changed', () => {
    renderComputer({ name: 'LT-1', restoredAt: null });

    expect(textOf(rowOf('LT-1'))).not.toContain(RESTORED);
  });
});
