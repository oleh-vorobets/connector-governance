const statuses = ['confirmed', 'outstanding', 'failed', 'silent'] as const;

/** The API refuses a longer search. */
const MAX_SEARCH_LENGTH = 255;

const UUID = /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i;

/** Reads the filter from the page address. What it does not know, it ignores. */
export function readComputerFilter(
  params: Record<string, string | string[] | undefined>,
) {
  const [status] = [params.status].flat();
  const [search = ''] = [params.search].flat();

  return {
    status: statuses.find((known) => known === status),
    search: search.trim().slice(0, MAX_SEARCH_LENGTH) || undefined,
  };
}

export const isComputerId = (value: unknown): value is string =>
  typeof value === 'string' && UUID.test(value);
