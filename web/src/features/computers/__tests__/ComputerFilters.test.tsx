import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { IComputerFilter } from '@/services/computers/types';
import { buildComputer, buildCounts, buildList } from './fixtures';
import { renderComputerList } from './renderComputerList';

const list = buildList({
  counts: buildCounts({ confirmed: 6, outstanding: 3, failed: 1, silent: 2 }),
  items: [buildComputer({ name: 'LT-1' })],
});

function filterLinks() {
  const navigation = screen.getByRole('navigation', {
    name: 'Filter by status',
  });
  return within(navigation).getAllByRole('link');
}

function targets() {
  return filterLinks().map((link) => {
    const { pathname, searchParams } = new URL(
      link.getAttribute('href') ?? '',
      'http://localhost',
    );
    return { pathname, query: Object.fromEntries(searchParams) };
  });
}

function searchForm() {
  const search = within(screen.getByRole('search'));
  const box = search.getByRole<HTMLInputElement>('searchbox', {
    name: 'Search by name',
  });
  const button = search.getByRole<HTMLButtonElement>('button', {
    name: 'Search',
  });
  if (!box.form) throw new Error('The search box is outside a form');
  return { box, button, form: box.form };
}

describe('ComputerListView status filter', () => {
  it('links to every status with its count, those needing attention first', () => {
    renderComputerList({ list });

    const links = filterLinks();
    expect(links).toHaveLength(5);
    ['All 12', 'Failed 1', 'Silent 2', 'Outstanding 3', 'Confirmed 6'].forEach(
      (name, index) => expect(links[index]).toHaveAccessibleName(name),
    );
  });

  it('puts the status in the address', () => {
    renderComputerList({ list });

    expect(filterLinks().map((link) => link.getAttribute('href'))).toEqual([
      '/en/computers',
      '/en/computers?status=failed',
      '/en/computers?status=silent',
      '/en/computers?status=outstanding',
      '/en/computers?status=confirmed',
    ]);
  });

  it.each(['lt', 'R&D 50%'])(
    'keeps the search "%s" in every link',
    (search) => {
      renderComputerList({ list, filter: { status: 'silent', search } });

      const pathname = '/en/computers';
      expect(targets()).toEqual([
        { pathname, query: { search } },
        { pathname, query: { status: 'failed', search } },
        { pathname, query: { status: 'silent', search } },
        { pathname, query: { status: 'outstanding', search } },
        { pathname, query: { status: 'confirmed', search } },
      ]);
    },
  );

  it.each<{ filter: IComputerFilter; chosen: string }>([
    { filter: {}, chosen: 'All 12' },
    { filter: { search: 'lt' }, chosen: 'All 12' },
    { filter: { status: 'silent' }, chosen: 'Silent 2' },
  ])('marks only $chosen as chosen for $filter', ({ filter, chosen }) => {
    renderComputerList({ list, filter });

    const marked = filterLinks().filter((link) =>
      link.hasAttribute('aria-current'),
    );
    expect(marked).toHaveLength(1);
    expect(marked[0]).toHaveAccessibleName(chosen);
    expect(marked[0]).toHaveAttribute('aria-current', 'true');
  });
});

describe('ComputerListView search', () => {
  it('sends the name to the computers page', () => {
    renderComputerList({ list, filter: { search: 'lt' } });

    const { box, button, form } = searchForm();
    expect(box).toHaveValue('lt');
    expect(form).toHaveAttribute('action', '/en/computers');
    expect(form.method).toBe('get');
    expect(button.type).toBe('submit');
    expect(button.form).toBe(form);
    expect(Object.fromEntries(new FormData(form))).toEqual({ search: 'lt' });
  });

  it('keeps the chosen status', () => {
    renderComputerList({ list, filter: { status: 'failed', search: 'lt' } });

    expect(Object.fromEntries(new FormData(searchForm().form))).toEqual({
      status: 'failed',
      search: 'lt',
    });
  });

  it('is empty without a search', () => {
    renderComputerList({ list });

    expect(searchForm().box).toHaveValue('');
  });

  it.each([
    { next: 'no search', filter: {}, value: '' },
    { next: 'another search', filter: { search: 'mac' }, value: 'mac' },
  ])(
    'replaces what was typed when the page changes to $next',
    ({ filter, value }) => {
      const { renderAgain } = renderComputerList({
        list,
        filter: { search: 'xyz' },
      });
      fireEvent.change(searchForm().box, { target: { value: 'xyz typed' } });

      renderAgain({ filter });

      expect(searchForm().box).toHaveValue(value);
    },
  );
});
