import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { buildComputers, buildCounts, buildList } from './fixtures';
import { renderComputerList } from './renderComputerList';

const counts = buildCounts({
  confirmed: 60,
  outstanding: 20,
  failed: 10,
  silent: 250,
});

describe('ComputerListView with more computers than it shows', () => {
  it('says how many of all computers are shown', () => {
    renderComputerList({
      list: buildList({ counts, items: buildComputers(200) }),
    });

    expect(
      screen.getByText(
        'Showing the first 200 of 340 computers. Search by name to find the others.',
      ),
    ).toBeVisible();
  });

  it('counts only the chosen status', () => {
    renderComputerList({
      list: buildList({
        counts,
        items: buildComputers(200, { status: 'silent' }),
      }),
      filter: { status: 'silent' },
    });

    expect(
      screen.getByText(
        'Showing the first 200 of 250 computers. Search by name to find the others.',
      ),
    ).toBeVisible();
  });

  it('does not guess the total of a search', () => {
    renderComputerList({
      list: buildList({ counts, items: buildComputers(200) }),
      filter: { search: 'lt' },
    });

    expect(
      screen.getByText(
        'Showing only the first 200 matches. Type more of the name to narrow the list.',
      ),
    ).toBeVisible();
    expect(screen.queryByText(/of 340/)).not.toBeInTheDocument();
  });
});

describe('ComputerListView showing every computer it found', () => {
  it.each([
    {
      found: 'exactly 200 computers',
      list: buildList({ items: buildComputers(200) }),
      filter: {},
    },
    {
      found: 'exactly 200 computers with the status',
      list: buildList({
        counts: { ...counts, silent: 200 },
        items: buildComputers(200, { status: 'silent' }),
      }),
      filter: { status: 'silent' as const },
    },
    {
      found: 'fewer than 200 matches',
      list: buildList({ counts, items: buildComputers(5) }),
      filter: { search: 'lt' },
    },
  ])('mentions no limit for $found', ({ list, filter }) => {
    renderComputerList({ list, filter });

    expect(screen.getByRole('table', { name: 'Computers' })).toBeVisible();
    expect(screen.queryByText(/^Showing/)).not.toBeInTheDocument();
  });
});
