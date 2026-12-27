import { describe, expect, it } from 'vitest';
import { isComputerId, readComputerFilter } from '@/schemas/computers';

describe('readComputerFilter', () => {
  it.each(['confirmed', 'outstanding', 'failed', 'silent'])(
    'keeps the known status %s',
    (status) => {
      expect(readComputerFilter({ status })).toEqual({ status });
    },
  );

  it.each([
    ['unknown', 'broken'],
    ['named like an object method', 'toString'],
    ['empty', ''],
    ['missing', undefined],
  ])('drops a status that is %s', (_case, status) => {
    expect(readComputerFilter({ status })).toEqual({});
  });

  it('trims the search', () => {
    expect(readComputerFilter({ search: '  Лаб 3&4 ' })).toEqual({
      search: 'Лаб 3&4',
    });
  });

  it.each([
    ['empty', ''],
    ['only spaces', '   '],
    ['missing', undefined],
  ])('drops a search that is %s', (_case, search) => {
    expect(readComputerFilter({ search })).toEqual({});
  });

  it('keeps a search of 255 characters', () => {
    const search = 'a'.repeat(255);

    expect(readComputerFilter({ search })).toEqual({ search });
  });

  it('cuts a longer search to 255 characters, not counting the spaces around it', () => {
    expect(readComputerFilter({ search: `  ${'a'.repeat(256)}` })).toEqual({
      search: 'a'.repeat(255),
    });
  });

  it('takes the first value of a repeated parameter', () => {
    expect(
      readComputerFilter({
        status: ['failed', 'silent'],
        search: [' first ', 'second'],
      }),
    ).toEqual({ status: 'failed', search: 'first' });
  });

  it('does not look past an unusable first value', () => {
    expect(
      readComputerFilter({ status: ['broken', 'failed'], search: ['', 'lab'] }),
    ).toEqual({});
  });

  it('keeps a usable search next to an unknown status', () => {
    expect(readComputerFilter({ status: 'broken', search: 'lab' })).toEqual({
      search: 'lab',
    });
  });

  it('ignores unrelated parameters', () => {
    expect(
      readComputerFilter({ status: 'failed', page: '2', sort: ['name', 'id'] }),
    ).toEqual({ status: 'failed' });
  });

  it('returns an empty filter for an empty query', () => {
    expect(readComputerFilter({})).toEqual({});
  });
});

describe('isComputerId', () => {
  const id = '3f2b8c1e-5d4a-4e6f-9a7b-1c2d3e4f5a6b';

  it.each([id, '3F2B8C1E-5D4A-4E6F-9A7B-1C2D3E4F5A6B'])(
    'accepts the UUID %s',
    (value) => {
      expect(isComputerId(value)).toBe(true);
    },
  );

  it.each([
    ['another string', 'computer-1'],
    ['an empty string', ''],
    ['a UUID with text before it', `x${id}`],
    ['a UUID with text after it', `${id}/policy`],
    ['a UUID on one of several lines', `x\n${id}\nx`],
    ['a UUID with a letter outside a-f', id.replace('3f', '3g')],
    ['undefined', undefined],
    ['null', null],
    ['a number', 42],
    ['a UUID inside an array', [id]],
  ])('refuses %s', (_case, value) => {
    expect(isComputerId(value)).toBe(false);
  });
});
