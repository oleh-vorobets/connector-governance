import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { buildComputer, buildList } from './fixtures';
import {
  PUBLISHED_AT,
  cellOf,
  renderComputer,
  renderComputerList,
  rowOf,
  textOf,
  timesIn,
} from './renderComputerList';

const CONFIRMED_AT = '2026-03-09T09:41:00.000Z';

describe('ComputerListView table', () => {
  it('is named and has one column per fact', () => {
    renderComputerList();

    const table = screen.getByRole('table', { name: 'Computers' });
    const columns = within(table)
      .getAllByRole('columnheader')
      .map(({ textContent }) => textContent);
    expect(columns).toEqual([
      'Computer',
      'Status',
      'Published',
      'Confirmed',
      'Last check-in',
      'Actions',
    ]);
  });

  it('keeps the order of the list and names each row by computer and system', () => {
    renderComputerList({
      list: buildList({
        items: [
          buildComputer({ name: 'ZED-9', platform: 'macos', status: 'failed' }),
          buildComputer({ name: 'ALPHA-1', platform: 'windows' }),
          buildComputer({ name: 'MID-5', platform: 'linux' }),
        ],
      }),
    });

    const headers = screen.getAllByRole('rowheader').map(textOf);
    expect(headers).toEqual([
      expect.stringMatching(/ZED-9.*macOS/),
      expect.stringMatching(/ALPHA-1.*Windows/),
      expect.stringMatching(/MID-5.*Linux/),
    ]);
  });

  it('has a button in each row that removes its computer', () => {
    renderComputerList({
      list: buildList({
        items: [
          buildComputer({ name: 'LT-1' }),
          buildComputer({ name: 'LT-2' }),
        ],
      }),
    });

    for (const name of ['LT-1', 'LT-2']) {
      expect(
        within(rowOf(name)).getByRole('button', { name: `Remove ${name}` }),
      ).toBeVisible();
    }
  });
});

describe('ComputerListView publication and confirmation', () => {
  it.each(['confirmed', 'failed', 'silent'] as const)(
    'shows both times when a %s computer has the current version',
    (status) => {
      renderComputer({
        name: 'LT-1',
        status,
        appliedVersion: 14,
        confirmedAt: CONFIRMED_AT,
      });

      expect(timesIn(cellOf('LT-1', 'Published'))).toEqual([PUBLISHED_AT]);
      expect(timesIn(cellOf('LT-1', 'Confirmed'))).toEqual([CONFIRMED_AT]);
      expect(textOf(cellOf('LT-1', 'Confirmed'))).not.toContain(
        'Not confirmed',
      );
    },
  );

  it.each([
    { version: 'an older version', appliedVersion: 13, at: CONFIRMED_AT },
    { version: 'no version', appliedVersion: null, at: null },
  ])(
    'says "Not confirmed" without a time for $version',
    ({ appliedVersion, at }) => {
      renderComputer({
        name: 'LT-1',
        status: 'outstanding',
        appliedVersion,
        confirmedAt: at,
      });

      const cell = cellOf('LT-1', 'Confirmed');
      expect(textOf(cell)).toBe('Not confirmed');
      expect(timesIn(cell)).toEqual([]);
      expect(timesIn(cellOf('LT-1', 'Published'))).toEqual([PUBLISHED_AT]);
    },
  );

  it('says "Not published yet" before the first publication', () => {
    const computer = buildComputer({
      name: 'LT-1',
      status: 'outstanding',
      appliedVersion: null,
      confirmedAt: null,
    });
    renderComputerList({
      list: buildList({ policyVersion: 0, items: [computer] }),
      publishedAt: null,
    });

    const cell = cellOf('LT-1', 'Published');
    expect(textOf(cell)).toBe('Not published yet');
    expect(timesIn(cell)).toEqual([]);
  });
});

describe('ComputerListView last check-in', () => {
  it('shows the exact time and how long ago it was', () => {
    const lastCheckInAt = '2026-03-10T11:57:00.000Z';
    renderComputer({ name: 'LT-1', lastCheckInAt });

    const cell = cellOf('LT-1', 'Last check-in');
    expect(timesIn(cell)).toEqual([lastCheckInAt]);
    expect(textOf(cell)).toContain('3 minutes ago');
  });

  it.each(['2026-03-10T12:00:20.000Z', '2026-03-10T12:02:00.000Z'])(
    'does not read as the future when the clocks differ: %s',
    (lastCheckInAt) => {
      renderComputer({ name: 'LT-1', lastCheckInAt });

      const cell = cellOf('LT-1', 'Last check-in');
      expect(timesIn(cell)).toEqual([lastCheckInAt]);
      expect(textOf(cell)).not.toMatch(/\bin\b/);
    },
  );

  it('says that there was none yet', () => {
    renderComputer({ name: 'LT-1', lastCheckInAt: null });

    const cell = cellOf('LT-1', 'Last check-in');
    expect(textOf(cell)).toBe('No check-in yet');
    expect(timesIn(cell)).toEqual([]);
  });
});
