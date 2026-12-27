import { refresh } from 'next/cache';
import { redirect } from 'next/navigation';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { removeComputer } from '@/features/computers/RemoveComputer/actions';
import { ApiError } from '@/lib/api';
import { requireAdministrator } from '@/services/auth';
import { removeComputer as removeOnBackend } from '@/services/computers';

vi.mock('@/services/auth', () => ({ requireAdministrator: vi.fn() }));
vi.mock('@/services/computers', () => ({ removeComputer: vi.fn() }));
vi.mock('next/cache', () => ({ refresh: vi.fn() }));

const ID = '3f2b8c1e-5d47-4a90-9c36-7e1f0b2d4a68';

const outages = [
  { reason: new ApiError(500) },
  { reason: new ApiError(503) },
  { reason: new TypeError('fetch failed') },
];

beforeEach(() => {
  vi.resetAllMocks();
});

describe('removeComputer', () => {
  it('removes the computer on the backend and refreshes the page', async () => {
    await expect(removeComputer(ID)).resolves.toBe('removed');

    expect(vi.mocked(removeOnBackend).mock.calls).toEqual([[ID]]);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('counts a computer that someone else removed already as removed', async () => {
    vi.mocked(removeOnBackend).mockRejectedValue(new ApiError(404));

    await expect(removeComputer(ID)).resolves.toBe('removed');

    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it.each(outages)(
    'is unavailable when the removal fails with "$reason.message"',
    async ({ reason }) => {
      vi.mocked(removeOnBackend).mockRejectedValue(reason);

      await expect(removeComputer(ID)).resolves.toBe('unavailable');

      expect(refresh).not.toHaveBeenCalled();
    },
  );

  it.each(outages)(
    'is unavailable when the session check fails with "$reason.message"',
    async ({ reason }) => {
      vi.mocked(requireAdministrator).mockRejectedValue(reason);

      await expect(removeComputer(ID)).resolves.toBe('unavailable');

      expect(removeOnBackend).not.toHaveBeenCalled();
      expect(refresh).not.toHaveBeenCalled();
    },
  );

  it('redirects to the login page when the session has ended', async () => {
    vi.mocked(requireAdministrator).mockImplementation(() =>
      Promise.resolve().then(() => redirect('/en/login')),
    );

    await expect(removeComputer(ID)).rejects.toHaveProperty(
      'digest',
      expect.stringContaining(';/en/login;'),
    );

    expect(removeOnBackend).not.toHaveBeenCalled();
  });

  it.each(['', 'TRN-LT-0142', '../policy', `${ID}/..`])(
    'throws on the id "%s", which is not a UUID',
    async (id) => {
      await expect(removeComputer(id)).rejects.toThrow();

      expect(removeOnBackend).not.toHaveBeenCalled();
      expect(refresh).not.toHaveBeenCalled();
    },
  );

  it('throws an unexpected error on', async () => {
    const bug = new Error('bug');
    vi.mocked(removeOnBackend).mockRejectedValue(bug);

    await expect(removeComputer(ID)).rejects.toBe(bug);

    expect(refresh).not.toHaveBeenCalled();
  });
});
