import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { IComputerFilter } from '@/services/computers/types';
import { buildCounts, buildList } from './fixtures';
import { renderComputerList } from './renderComputerList';

const noMatch = buildList({
  counts: buildCounts({ confirmed: 4, silent: 1 }),
  items: [],
});

function expectWayBack() {
  expect(
    screen.getByRole('link', { name: 'Show all computers' }),
  ).toHaveAttribute('href', '/en/computers');
  expect(
    screen.getByRole('navigation', { name: 'Filter by status' }),
  ).toBeVisible();
  expect(screen.getByRole('search')).toBeVisible();
}

describe('ComputerListView without computers', () => {
  it.each<{ filter: IComputerFilter }>([
    { filter: {} },
    { filter: { status: 'failed', search: 'xyz' } },
  ])(
    'explains how a computer appears, for the filter $filter',
    ({ filter }) => {
      renderComputerList({ list: buildList(), filter });

      expect(
        screen.getByRole('heading', { name: 'No computers yet' }),
      ).toBeVisible();
      expect(
        screen.getByText(
          'A computer appears here by itself once the agent is installed on it and running.',
        ),
      ).toBeVisible();
      expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
      expect(screen.queryByRole('search')).not.toBeInTheDocument();
      expect(screen.queryByRole('table')).not.toBeInTheDocument();
    },
  );
});

describe('ComputerListView without a match', () => {
  it('names the search and offers all computers', () => {
    renderComputerList({ list: noMatch, filter: { search: 'xyz' } });

    expect(
      screen.getByRole('heading', { name: 'No computer name contains “xyz”' }),
    ).toBeVisible();
    expect(
      screen.queryByText(/Only computers with the status/),
    ).not.toBeInTheDocument();
    expectWayBack();
  });

  it('says that only one status was searched', () => {
    renderComputerList({
      list: noMatch,
      filter: { status: 'silent', search: 'xyz' },
    });

    expect(
      screen.getByRole('heading', { name: 'No computer name contains “xyz”' }),
    ).toBeVisible();
    expect(
      screen.getByText(
        /Only computers with the status “Silent” were searched\./,
      ),
    ).toBeVisible();
    expectWayBack();
  });

  it('names the status that no computer has', () => {
    renderComputerList({ list: noMatch, filter: { status: 'failed' } });

    expect(
      screen.getByRole('heading', {
        name: 'No computers with the status “Failed”',
      }),
    ).toBeVisible();
    expectWayBack();
  });
});
