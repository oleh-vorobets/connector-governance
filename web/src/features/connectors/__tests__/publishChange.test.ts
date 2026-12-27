import { refresh } from 'next/cache';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { publishChange } from '@/features/connectors/ConnectorList/actions';
import { ApiError } from '@/lib/api';
import { publishPolicy } from '@/services/policy';

vi.mock('@/services/policy');

vi.mock('next/cache', () => ({ refresh: vi.fn() }));

const change = { basedOnVersion: 7, approvedConnectorIds: ['github', 'slack'] };

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(publishPolicy).mockResolvedValue({
    version: 8,
    publishedAt: '2026-12-01T09:30:00.000Z',
    publishedBy: 'admin@acme.test',
    approvedConnectorIds: ['github', 'slack'],
  });
});

describe('publishChange accepted', () => {
  it('publishes the change', async () => {
    await publishChange(change);

    expect(vi.mocked(publishPolicy).mock.calls).toEqual([
      [{ basedOnVersion: 7, approvedConnectorIds: ['github', 'slack'] }],
    ]);
  });

  it('answers with the version of the new policy and refreshes the page', async () => {
    await expect(publishChange(change)).resolves.toEqual({
      status: 'published',
      version: 8,
    });
    expect(refresh).toHaveBeenCalledTimes(1);
  });
});

describe('publishChange refused', () => {
  it.each([
    { reason: new ApiError(409), status: 'conflict' },
    { reason: new ApiError(400), status: 'rejected' },
    { reason: new ApiError(422), status: 'rejected' },
  ])(
    'answers "$status" to "$reason.message" and refreshes the page',
    async ({ reason, status }) => {
      vi.mocked(publishPolicy).mockRejectedValue(reason);

      await expect(publishChange(change)).resolves.toEqual({ status });
      expect(refresh).toHaveBeenCalledTimes(1);
    },
  );

  // A redirect or a refresh here would lose the administrator's review.
  it.each([
    { reason: new ApiError(401), status: 'sessionEnded' },
    { reason: new ApiError(429), status: 'unavailable' },
    { reason: new ApiError(500), status: 'unavailable' },
    { reason: new ApiError(503), status: 'unavailable' },
    { reason: new TypeError('fetch failed'), status: 'unavailable' },
  ])(
    'answers "$status" to "$reason.message" and leaves the page as it is',
    async ({ reason, status }) => {
      vi.mocked(publishPolicy).mockRejectedValue(reason);

      await expect(publishChange(change)).resolves.toEqual({ status });
      expect(refresh).not.toHaveBeenCalled();
    },
  );

  it('throws an unexpected error on', async () => {
    const bug = new Error('bug');
    vi.mocked(publishPolicy).mockRejectedValue(bug);

    await expect(publishChange(change)).rejects.toBe(bug);
  });
});

describe('publishChange with invalid input', () => {
  it.each([
    { name: 'nothing', input: undefined },
    { name: 'no version', input: { approvedConnectorIds: ['slack'] } },
    { name: 'no connector ids', input: { basedOnVersion: 7 } },
  ])(
    'answers "rejected" to $name without asking the backend',
    async ({ input }) => {
      await expect(publishChange(input)).resolves.toEqual({
        status: 'rejected',
      });
      expect(publishPolicy).not.toHaveBeenCalled();
    },
  );
});
